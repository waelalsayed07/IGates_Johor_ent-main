import { Entity, Schema, Repository, Client, EntityData } from 'redis-om';
import Redis from 'redis';

export type DynamicEntityData = EntityData;

// dynamic-index.manager.ts
import { Inject, Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RedisService } from './redis.service';

export type SearchCondition = {
  field: string;
  value: string | number;
  operator?: 'AND' | 'OR' | 'BETWEEN' | 'NOT';
};
@Injectable()
export class DynamicIndexManager implements OnModuleDestroy {
  private repos = new Map<string, Repository<EntityData>>();
  private schemas = new Map<
    string,
    Record<string, 'text' | 'string' | 'number'>
  >();

  constructor(
    @Inject('REDIS_OM_CLIENT') private readonly client: Client,
    @Inject('REDIS_RAW_CLIENT')
    private readonly rawClient: Redis.RedisClientType,
    private readonly configService: ConfigService,
    private readonly redisService: RedisService,
  ) {}

  private toOmSchemaDef(data: Record<string, any>, exactKeys: string[]) {
    const schemaDef: Record<string, any> = {};
    const typeMap: Record<string, 'text' | 'string' | 'number'> = {};

    for (const [key, value] of Object.entries(data)) {
      if (typeof value === 'number') {
        schemaDef[key] = { type: 'number' };
        typeMap[key] = 'number';
      } else if (typeof value === 'boolean' || exactKeys.includes(key)) {
        schemaDef[key] = { type: 'string' };
        typeMap[key] = 'string';
      } else {
        schemaDef[key] = { type: 'string' };
        typeMap[key] = 'string';
      }
    }

    return { schemaDef, typeMap };
  }

  private async getRepo(
    indexName: string,
    seedData: Record<string, any>,
    exactKeys: string[] = [],
  ) {
    if (this.repos.has(indexName)) return this.repos.get(indexName)!;

    const { schemaDef, typeMap } = this.toOmSchemaDef(seedData, exactKeys);

    const schema = new Schema(indexName, schemaDef, {
      dataStructure: 'JSON',
      indexName,
    });

    const repo = this.client.fetchRepository(schema);
    await repo.createIndex().catch(() => {});
    this.repos.set(indexName, repo);
    this.schemas.set(indexName, typeMap);

    return repo;
  }
  async dropIndex(indexName: string, keepDocs = false) {
    try {
      const args = keepDocs ? [indexName, 'KEEPDOCS'] : [indexName];
      await this.rawClient.sendCommand(['FT.DROPINDEX', ...args]);

      // Remove from in-memory maps
      this.repos.delete(indexName);
      this.schemas.delete(indexName);
      console.log('after remove repo and schema');
      // 🔥 Remove all docs if keepDocs = false
      if (!keepDocs) {
        console.log('in remove docu');
        const pattern = `${indexName}:*`; // adjust pattern if your keys differ
        let cursor = 0;
        do {
          const reply = (await this.rawClient.sendCommand([
            'SCAN',
            cursor.toString(),
            'MATCH',
            pattern,
            'COUNT',
            '1000',
          ])) as [string, string[]];

          const [newCursor, keys] = reply;
          console.log('after search');
          cursor = parseInt(newCursor, 10);

          if (keys.length > 0) {
            await this.rawClient.sendCommand(['DEL', ...keys]);
            console.log(
              `🗑️ Deleted ${keys.length} docs for index ${indexName}`,
            );
          }
        } while (cursor !== 0);
      }

      console.log(`🗑️ Dropped index ${indexName} (keepDocs=${keepDocs})`);
      return true;
    } catch (err: any) {
      if (err.message.includes('Unknown Index name')) {
        console.warn(`⚠️ Index ${indexName} does not exist`);
        return false;
      }
      throw err;
    }
  }
  
  async flushByPrefix(prefix: string) {
    const keys = await this.rawClient.keys(`${prefix}:*`);
    if (keys.length > 0) {
      await this.rawClient.del(keys);
      console.log(`🧹 Flushed ${keys.length} keys for ${prefix}`);
    } else {
      console.log(`No keys found for ${prefix}`);
    }
  }

  async ensureRepo(indexName: string) {
    console.log(`index:`, indexName);

    // ✅ normalize Redis index name
    const redisIndexName = indexName;

    // Return cached repo if exists
    let repo = this.repos.get(indexName);
    if (repo) return repo;

    // 1️⃣ Find a sample key for this prefix
    const keys = await this.rawClient.keys(`${indexName}:*`);
    if (!keys.length) {
      throw new Error(`❌ Cannot build repo for ${indexName}, no keys found`);
    }

    // Skip internal meta keys if possible
    const sampleKey = keys.find((k) => !k.includes(':index:')) || keys[0];
    const type = await this.rawClient.type(sampleKey);

    let sampleData: any;
    if (type === 'hash') {
      sampleData = await this.rawClient.hGetAll(sampleKey);
    } else if (type === 'json' || type === 'ReJSON-RL') {
      sampleData = await this.rawClient.json.get(sampleKey, { path: '$' });
      if (Array.isArray(sampleData) && sampleData.length === 1) {
        sampleData = sampleData[0];
      }
    } else {
      throw new Error(
        `❌ Unsupported Redis type for schema detection: ${type}`,
      );
    }

    if (!sampleData || Object.keys(sampleData).length === 0) {
      throw new Error(
        `❌ Cannot build schema for ${indexName}, sample key has no data`,
      );
    }

    // 2️⃣ Build schema dynamically from sample
    const { schemaDef, typeMap } = this.toOmSchemaDef(sampleData, []);
    const schema = new Schema(indexName, schemaDef, {
      dataStructure: 'JSON',
      indexName: redisIndexName, // 👈 force consistent index naming
    });

    // 3️⃣ Create repo and index
    repo = this.client.fetchRepository(schema);

    try {
      await repo.createIndex();
    } catch (err: any) {
      if (!err.message.includes('Index already exists')) {
        throw err;
      }
    }

    // 4️⃣ Wait until Redis confirms the index exists
    let tries = 0;
    while (tries < 10) {
      try {
        await this.rawClient.ft.info(redisIndexName); // 👈 use normalized name
        break; // index ready ✅
      } catch (err: any) {
        if (err.message.includes('Unknown Index')) {
          await new Promise((r) => setTimeout(r, 200)); // wait 200ms
          tries++;
        } else {
          throw err;
        }
      }
    }

    if (tries === 10) {
      throw new Error(`❌ Index ${redisIndexName} not available after retries`);
    }

    // 5️⃣ Cache repo + schema map
    this.repos.set(indexName, repo);
    this.schemas.set(indexName, typeMap);

    return repo;
  }

  private normalizeKey(indexName: string, key: string): string {
    // Remove repeated index prefixes
    const prefix = `${indexName}:`;
    while (key.startsWith(prefix + indexName + ':')) {
      key = key.replace(prefix, '');
    }

    // Ensure only one prefix
    if (!key.startsWith(prefix)) {
      key = prefix + key.replace(/^:+/, ''); // remove leading colons
    }

    return key;
  }
  async get(indexName: string, key: string) {
    const normalizedKey = this.normalizeKey(indexName, key);
    const entityId = normalizedKey.replace(`${indexName}:`, '');

    let repo = this.repos.get(indexName);

    if (!repo) {
      console.warn(
        `⚠️ Repo for ${indexName} not found, creating fallback schema`,
      );

      // fallback schema: single text field (safe default)
      const schema = new Schema(
        indexName,
        { value: { type: 'text' } },
        {
          dataStructure: 'JSON',
          indexName: indexName,
        },
      );

      repo = this.client.fetchRepository(schema);
      try {
        await repo.createIndex();
      } catch (err: any) {
        if (!err.message.includes('Index already exists')) throw err;
      }

      this.repos.set(indexName, repo);
      this.schemas.set(indexName, { value: 'text' });
    }

    // fetch entity
    let entity = await repo.fetch(entityId);

    if ('toJSON' in entity && typeof (entity as any).toJSON === 'function') {
      return (entity as any).toJSON();
    }

    return entity; // fallback plain object
  }

  async getAll(indexName: string) {
    // ✅ ensure we have a repo
    let repo = this.repos.get(indexName);
    if (!repo) {
      repo = await this.ensureRepo(indexName);
    }

    // 🔎 fetch all docs
    const results = await repo.search().return.all();

    // Convert entities to plain objects
    return results.map((entity: any) =>
      'toJSON' in entity && typeof entity.toJSON === 'function'
        ? entity.toJSON()
        : entity,
    );
  }
  async upsert(
    indexName: string,
    key: string,
    data: any,
    exactKeys: string[] = [],
  ) {
    const normalizedKey = this.normalizeKey(indexName, key);
    console.log(`normalized: `, normalizedKey);
    // 🔑 Try cached repo
    let repo = this.repos.get(indexName);

    if (!repo) {
      // ⚡ First time -> build schema from provided `data`
      const { schemaDef, typeMap } = this.toOmSchemaDef(data, exactKeys);

      const schema = new Schema(indexName, schemaDef, {
        dataStructure: 'JSON',
        indexName: indexName, // normalize index name
      });

      repo = this.client.fetchRepository(schema);
      try {
        await repo.createIndex();
        console.log(`create index`);
      } catch (err: any) {
        if (!err.message.includes('Index already exists')) throw err;
      }

      this.repos.set(indexName, repo);
      this.schemas.set(indexName, typeMap);
    }

    // 📝 Use repo to save entity
    const entityId = normalizedKey.replace(`${indexName}:`, ''); // docId only
    let entity = await repo.fetch(entityId);

    Object.assign(entity, data);
    await repo.save(entity);

    console.log(`📝 Upserted ${normalizedKey} into ${indexName}`);
  }

  async remove(indexName: string, id: string) {
    console.log(`id:`, id, ' ', `index: `, indexName);
    const repo = this.repos.get(indexName);
    console.log(`repo`, repo);
    if (!repo) return 0;
    await repo.remove(id);
    return 1;
  }

  async search(indexName: string, conditions: SearchCondition[]) {
    indexName = `${indexName}`;

    let repo = this.repos.get(indexName);

    const typeMap = this.schemas.get(indexName);
    if (!repo || !typeMap) {
      console.log(`Repository for ${indexName} not found`);
      let exactMatch = this.configService.get('KEY_FOR_EXACT_SEARCH');
      await this.rebuildIndex(`${indexName}`, exactMatch);
      repo = this.repos.get(indexName);
      if (!repo) throw new Error(`❌ Failed to rebuild repo for ${indexName}`);
    }

    let q = repo.search();
    let started = false;
    console.log(`q`, q);
    for (const cond of conditions) {
      const { field, value, operator } = cond;
      const fieldType = this.schemas.get(indexName)?.[field] ?? 'string';
      console.log(field, value, operator, fieldType);
      const clause = (r: typeof q) => {
        if (operator === 'BETWEEN' && Array.isArray(value))
          return r.where(field).between(value[0], value[1]);
        if (operator === 'NOT') {
          if (fieldType === 'text')
            return r.where(field).not.match(value as string);
          return r.where(field).not.eq(value);
        }

        if (fieldType === 'text') return r.where(field).match(value as string);
        return r.where(field).eq(value);
      };

      if (!started) {
        q = clause(q);
        started = true;
      } else if (operator === 'OR') {
        q = q.or((r) => clause(r));
      } else {
        q = clause(q);
      }
    }
    console.log(`q`, q);
    return q.return.all();
  }
  async rebuildIndex(indexName: string, exactKeys: string[] = []) {
    console.log(`🔄 Rebuilding index ${indexName}`);

    // Ensure repository for the exact indexName only
    const repo = await this.ensureRepo(indexName);
    console.log(`repo`, repo);
    // Step 1: Detect prefix automatically
    // We'll scan the first few keys and infer the prefix before the first colon ':'
    let cursor = '0';
    let detectedPrefix: string | null = null;

    do {
      const res = await this.rawClient.scan(cursor, { COUNT: 1000 });
      cursor = res.cursor;
      const keys = res.keys ?? res[1] ?? [];
      console.log(`keys : `, keys);
      for (const key of keys) {
        if (key.includes(':')) {
          detectedPrefix = key.split(':')[0]; // take the first segment as prefix
          break;
        }
      }
    } while (!detectedPrefix && cursor !== '0');

    if (!detectedPrefix) {
      console.warn(
        '⚠️ Could not detect any key prefix, falling back to indexName as prefix',
      );
      detectedPrefix = indexName;
    }

    console.log(`Detected prefix: ${detectedPrefix}`);

    // Step 2: Use detected prefix to scan only relevant keys
    cursor = '0';
    const keyPattern = `${detectedPrefix}:*`;

    do {
      const res = await this.rawClient.scan(cursor, {
        MATCH: keyPattern,
        COUNT: 100,
      });
      cursor = res.cursor;
      const keys = res.keys ?? res[1] ?? [];

      for (const key of keys) {
        const type = await this.rawClient.type(key);
        let data: any = null;

        if (type === 'hash') {
          data = await this.rawClient.hGetAll(key);
        } else if (type === 'ReJSON-RL' || type === 'json') {
          data = await this.rawClient.json.get(key, { path: '$' });
          if (Array.isArray(data) && data.length === 1) {
            data = data[0];
          }
        } else {
          console.warn(`⚠️ Skipping key ${key}, unsupported type: ${type}`);
          continue;
        }

        if (!data || Object.keys(data).length === 0) continue;
        await this.upsert(indexName, key, data, exactKeys);
      }
    } while (cursor !== '0');

    console.log(`✅ Index ${indexName} rebuilt & cache refreshed`);
  }

  /**
   * Rebuild all previously created indexes by scanning Redis keys.
   * Call this automatically when the NestJS module initializes.
   */
  async onModuleInit() {
    console.log('✅ Redis connected');
    await this.reloadIndexWithData();
  }
  async reloadIndexWithData() {
    const existingIndexes: string[] = await this.rawClient.sendCommand([
      'FT._LIST',
    ]);
    console.log('📌 Existing indexes in Redis:', existingIndexes);

    for (let indexName of existingIndexes) {
      try {
        indexName = indexName;

        // quick probe doc
        const tempRepo = this.client.fetchRepository(
          new Schema(
            indexName,
            {},
            { dataStructure: 'JSON', indexName: `${indexName}` },
          ),
        );

        const sample = await tempRepo.search().return.first();
        if (!sample) {
          console.log(
            `ℹ️ No documents found for index ${indexName}, skipping schema build`,
          );
          continue;
        }

        const { schemaDef, typeMap } = this.toOmSchemaDef(sample as any, []);

        const schema = new Schema(indexName, schemaDef, {
          dataStructure: 'JSON',
          indexName,
        });
        const repo = this.client.fetchRepository(schema);

        // defensive: avoid re-creating index if already listed
        if (!existingIndexes.includes(indexName)) {
          console.log(`🆕 Creating index ${indexName}...`);
          await repo.createIndex().catch(() => {
            /* ignore if race */
          });
        }

        this.repos.set(indexName, repo);
        this.schemas.set(indexName, typeMap);

        // optional: warm cache
        const allDocs = await repo.search().return.all();
        console.log(`📂 Loaded ${allDocs.length} documents from ${indexName}`);
      } catch (err: any) {
        console.warn(`⚠️ Failed to reload index ${indexName}: ${err.message}`);
      }
    }
  }

  async onModuleDestroy() {
    await this.rawClient.quit();

    return this.client.close();
  }
}
