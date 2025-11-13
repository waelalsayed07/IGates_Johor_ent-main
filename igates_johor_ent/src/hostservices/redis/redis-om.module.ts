// src/redis-om/redis-om.module.ts
import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Client } from 'redis-om';
import { DynamicIndexManager } from './dynamic-index.manager';
import Redis, { createClient, RedisClientType } from 'redis';
import { RedisController } from './redis.controller';
import { RedisService } from './redis.service';

@Global()
@Module({
  controllers:[RedisController],
  providers: [
    RedisService,
    {
      provide: 'REDIS_OM_CLIENT',
      inject: [ConfigService],
      useFactory: async (config: ConfigService) => {
        const client = new Client();

        // redis-om expects a single connection string, not host/port object
        const url = `redis://${config.get('REDIS_HOST', '127.0.0.1')}:${config.get('REDIS_PORT', 6379)}`;

        const connectionUrl =  url;

        await client.open(connectionUrl);
        return client;
      },
    },
    {
      provide: 'REDIS_RAW_CLIENT',
      inject: [ConfigService],
      useFactory: async (config: ConfigService) => {
        const client: RedisClientType = createClient({
            url: `redis://${config.get('REDIS_HOST', '127.0.0.1')}:${config.get('REDIS_PORT', 6379)}`,
            });
        await client.connect();
        return client;
      },
    },
    DynamicIndexManager,
  ],
  exports: ['REDIS_OM_CLIENT', 'REDIS_RAW_CLIENT',DynamicIndexManager],
})
export class RedisOmModule {}
