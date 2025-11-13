import { RedisOmModule } from 'src/hostservices/redis/redis-om.module';
import { PermitsController } from './permits.controller';
import { PermitsService } from './permits.service';
/*
https://docs.nestjs.com/modules
*/

import { Module } from '@nestjs/common';

@Module({
    imports: [RedisOmModule],
    controllers: [PermitsController],
    providers: [
        PermitsService,],
    exports: [PermitsService],  // 👈 THIS is required

})
export class PermitsModule { }
