import { Controller, Post, Body, Get } from '@nestjs/common';
import { RedisService } from './redis.service';
import { DynamicIndexManager } from './dynamic-index.manager';

interface SearchCondition {
  field: string;
  value: string;
  operator?: 'AND' | 'OR';
}

@Controller('redis')
export class RedisController {
  constructor(
    private readonly dynamicIndexManager:DynamicIndexManager
  ) {}

  /**
   * Example body:
   * {
   *   "conditions": [
   *      { "field": "username", "value": "bb", "operator": "AND" },
   *      { "field": "country", "value": "OM" }
   *   ]
   * }
   */
  @Get()
  async inredis(){
    return 'in Redis'
  }
  @Post('dropIndex')
  async dropIndex(){
    await this.dynamicIndexManager.dropIndex("PERMITS",true);
  }
}
