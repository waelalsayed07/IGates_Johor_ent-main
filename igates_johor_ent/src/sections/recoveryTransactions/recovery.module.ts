import { HttpModule } from '@nestjs/axios';
import { RecoveryService } from './recovery.service';
/*
https://docs.nestjs.com/modules
*/

import { Module } from '@nestjs/common';

@Module({
  imports: [HttpModule],
  controllers: [],
  providers: [RecoveryService],
  exports:[RecoveryService]
})
export class RecoveryModule {}
