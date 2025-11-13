import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, RedisClientType } from 'redis';

export interface SearchCondition {
  field: string;
  value: string | number | [number, number]; // string, number, or range
  operator?: 'AND' | 'OR' | 'BETWEEN' | 'NOT';
}

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private client: RedisClientType;
  private indexSchemas: Record<string, Record<string, string>> = {};

  constructor(private configService: ConfigService) {
    this.client = createClient({
      socket: {
        host: this.configService.get<string>('REDIS_HOST', '127.0.0.1'),
        port: this.configService.get<number>('REDIS_PORT', 6379),
      },
      database: this.configService.get<number>('REDIS_DB', 0),
    });
  }

  async onModuleInit() {
    await this.client.connect();
    console.log('✅ Redis connected');

    // Load all existing indexes and populate indexSchemas
    // await this.loadIndexesWithData();
  }

  async onModuleDestroy() {
    if (this.client.isOpen) {
      await this.client.quit();
    }
  }
  // ✅ Load schema + data together
    public async loadIndexesWithData(limit = 10000) {
    try {
        const indexes = await this.loadExistingIndexes();
        const result: any[] = [];

        for (const idx of indexes) {
        const data = await this.loadIndexData(idx.indexName, limit);

        result.push({
            ...idx,
            sampleData: data,
        });
        }

        return result;
    } catch (err) {
        console.error('Error loading indexes and data:', err);
        throw err;
    }
    }


  // ✅ Load all existing RediSearch indexes and their schema
    private async loadExistingIndexes() {
        try {
            const indexes: string[] = await this.client.ft._list();
            const result: any[] = [];

            for (const indexName of indexes) {
            const info = await this.client.ft.info(indexName);

            // Convert attributes[] -> { fieldName: type }
            const schema: Record<string, string> = {};
            for (const attr of info.attributes) {
                schema[attr.attribute] = attr.type;
            }

            // ✅ Save schema in memory
            this.indexSchemas[indexName.replace(/^idx:/, '')] = schema;

            result.push({
                indexName,
                numDocs: info.num_docs,
                attributes: info.attributes.map(attr => ({
                field: attr.attribute,
                type: attr.type,
                })),
            });
            }

            return result;
        } catch (err) {
            console.error('Error listing indexes:', err);
            throw err;
        }
    }
    // ✅ Load all documents for a given index
    private async loadIndexData(indexName: string, limit = 10000) {
        try {
            const results = await this.client.ft.search(
            indexName,
            '*', // match everything
            {
                LIMIT: { from: 0, size: limit },
            }
            );
            console.log(results)

            // Convert docs into plain objects
            return results.documents.map((doc: any) => ({
            id: doc.id,
            ...doc.value
            }));
        } catch (err) {
            console.error(`Error loading data for index ${indexName}:`, err);
            throw err;
        }
    }

    // ✅ Generic index creation (also store schema types for smart queries)
    async createIndex<T extends object>(
        className: string,
        schema: Record<string, any>
    ) {
        const indexName = `idx:${className}`;

        // Track schema field types locally
        this.indexSchemas[className] = {};
        for (const [jsonPath, def] of Object.entries(schema)) {
        if (def.AS && def.type) {
            this.indexSchemas[className][def.AS] = def.type;
        }
        }

        try {
        await this.client.ft.create(indexName, schema, {
            ON: 'JSON',
            PREFIX: `${className}:`,
        });
        console.log(`✅ RediSearch index "${indexName}" created`);
        } catch (err: any) {
        if (err.message.includes('Index already exists')) {
            console.log(`⚠️ Index "${indexName}" already exists`);
        
        } else {
            throw err;
        }
        }
    }

    // ✅ Set JSON object
    async set(key: string, value: Record<string, any>) {
        return this.client.json.set(key, '$', value);
    }

    // ✅ Get JSON object
    async get<T = any>(key: string): Promise<T | null> {
        const result = await this.client.json.get(key);
        return result as T;
    }

    // ✅ Generic Search with operators & auto-TAG handling
    async search(className: string, conditions: SearchCondition[]): Promise<any> {


        try{

        const indexName = `idx:${className}`;
        const schema = this.indexSchemas[className] || {};

        let query = '';

        conditions.forEach((cond, i) => {
        let clause = '';

        const isTag = schema[cond.field] === 'TAG';

        if (cond.operator === 'BETWEEN' && Array.isArray(cond.value)) {
            clause = `@${cond.field}:[${cond.value[0]} ${cond.value[1]}]`;
        } else if (cond.operator === 'NOT') {
            clause = `-@${cond.field}:${isTag ? `{${cond.value}}` : cond.value}`;
        } else {
            clause = `@${cond.field}:${isTag ? `{${cond.value}}` : cond.value}`;
        }

        if (i === 0) {
            query += clause;
        } else {
            if (cond.operator === 'OR') {
            query += ` | ${clause}`;
            } else {
            query += ` ${clause}`; // default AND
            }
        }
        });

        console.log(`🔍 Searching in ${indexName} with query:`, query);
        return this.client.ft.search(indexName, query);
        }
        catch(ex){
                        console.error(`❌ Error ${ex}`);

        }
    }
    // ✅ Remove an item by key
    async remove(key: string): Promise<number> {
        try {
            const result = await this.client.del(key); // deletes the entire key
            if (result === 1) {
            console.log(`🗑️ Deleted key "${key}"`);
            } else {
            console.log(`⚠️ Key "${key}" not found`);
            }
            return result; // 1 = deleted, 0 = not found
        } catch (err) {
            console.error(`❌ Error deleting key "${key}":`, err);
            throw err;
        }
    }

}
