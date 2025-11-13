/*
https://docs.nestjs.com/controllers#controllers
*/

import { Body, Controller, Post } from '@nestjs/common';
// import { RedisScripts } from 'redis';
// import { RedisService, SearchCondition } from 'src/hostservices/redis/redis.service';

@Controller('permits')
export class PermitsController {
    constructor(
      // private readonly redisService:RedisService
    ){

    }
    // @Post('Search')
    //   async search(@Body('conditions') conditions: SearchCondition[]): Promise<any> {
    //     if (!conditions || conditions.length === 0) {
    //       return { error: 'conditions array is required' };
          
    //     }
    
    //     return await this.redisService.search('PERMITS',conditions);
    //   }
 }
