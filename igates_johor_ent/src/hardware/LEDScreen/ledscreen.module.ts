/*
https://docs.nestjs.com/modules
*/

import { Module } from '@nestjs/common';
import { LedScreenService } from './ledscreen.service';
import { LedScreenRequestURL } from './ledscreenRequestsURL';
import { HttpModule } from '@nestjs/axios';

@Module({
    imports: [HttpModule],
    controllers: [],
    providers: [LedScreenService,LedScreenRequestURL],
    exports:[LedScreenService,LedScreenRequestURL]
})
export class LedScreenModule {}
