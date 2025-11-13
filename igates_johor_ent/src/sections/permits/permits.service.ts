/*
https://docs.nestjs.com/providers#services
*/

import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DynamicIndexManager, SearchCondition } from 'src/hostservices/redis/dynamic-index.manager';

@Injectable()
export class PermitsService {
    private readonly specialKeys: string[];
  private readonly statusForRemove: string[];
  private readonly permitIndex: string;

  constructor(
    private readonly redisService: DynamicIndexManager,
    private readonly configService: ConfigService,
  ) {
    this.specialKeys =
      this.configService.get<string>('KEY_FOR_EXACT_SEARCH')?.split(',') ?? [];
    this.statusForRemove =
      this.configService.get<string>('STATUS_FOR_REMOVE_PERMITS')?.split(',') ?? [];
    this.permitIndex = this.configService.get<string>('PERMITS_REDIS_INDEX', 'permits');
  }

  /**
   * Create or update a permit in Redis
   */
  async createOrUpdatePermits(createPermit: any) {
    const data: Record<string, any> = JSON.parse(createPermit.EntityData);

    const redisId = `${data.PermitNumber}_${data.TruckPlateNumber}_${data.TruckPlateCode ?? ''}`;
    console.log(this.permitIndex,' ', redisId)
    if (this.statusForRemove.includes(data.StatusCode)) {
      await this.redisService.remove(this.permitIndex, redisId);
    } else {
      console.log(`permitIndex: ${this.permitIndex}`)
      const filteredData = (({
        Id,
        PermitNumber,
        PermitType,
        OperationType,
        StatusCode,
        TruckPlateNumber,
        TruckPlateCode,
        DriverName,
        DriverDocumentNumber,
        DriverAreaCode,
        DriverPhoneNumber,
        DriverId,
      }) => ({
        Id,
        PermitNumber,
        PermitType,
        OperationType,
        StatusCode,
        TruckPlateNumber,
        TruckPlateCode,
        DriverName,
        DriverDocumentNumber,
        DriverAreaCode,
        DriverPhoneNumber,
        DriverId,
      }))(data);



      await this.redisService.upsert(this.permitIndex, redisId, filteredData, this.specialKeys);
    }

    return { id: redisId, status: 'OK' };
  }
  async getPermitInfo(permitNumber:any){

    const filter: SearchCondition[] = [
      {
        field: 'PermitNumber',
        value: `${permitNumber}`,
        operator: 'AND',
      }
    ].filter(Boolean) as SearchCondition[];

    const permitsResult = await this.redisService.search(
      this.configService.get('PERMITS_REDIS_INDEX') ?? '',
      filter,
    );
    return permitsResult.length>0?permitsResult[0]:null;
  }
}
