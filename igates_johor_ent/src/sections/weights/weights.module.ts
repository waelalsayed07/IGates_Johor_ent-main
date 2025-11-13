import { WeightsController } from './weights.controller';
import { WeightsService } from './weights.service';
/*
https://docs.nestjs.com/modules
*/

import { Module } from '@nestjs/common';

@Module({
    imports: [],
    controllers: [WeightsController],
    providers: [
        WeightsService,],
    exports:[WeightsService]
})
export class WeightsModule { }
