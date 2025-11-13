// src/plc/plc.module.ts
import { Module } from '@nestjs/common';
import { PLC } from './plc.service';

@Module({
  providers: [PLC],
  exports: [PLC],
})
export class PLCModule {}
