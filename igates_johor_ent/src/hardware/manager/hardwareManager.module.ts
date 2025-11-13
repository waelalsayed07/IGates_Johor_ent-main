
import { Module } from '@nestjs/common';
import { PLC } from '../plcHardware/plc.service';
import { ConfigService } from '@nestjs/config';
import { LedScreenService } from '../LEDScreen/ledscreen.service';
import { StorageService } from 'src/storage.service';
import { WeighbridgeService } from '../weighbridge.service';
import { TransactionsWebSocket } from 'src/websockets/transactions.gateway';
import { DecisionUiGateway } from 'src/websockets/decision-ui.gateway';
import {HardwareManager }from './hardwareManager.service';
import { HttpModule } from '@nestjs/axios';
import { LedScreenRequestURL } from '../LEDScreen/ledscreenRequestsURL';

import { GatesClientWebSocket } from 'src/websockets/gates-client.gateway';
import { PLCModule } from '../plcHardware/plc.module';


@Module({
    imports: [HttpModule,PLCModule],
    controllers: [],
    providers: [ 
        
        ConfigService,
        LedScreenService,
        StorageService,
        WeighbridgeService,
        // TransactionsWebSocket,
        DecisionUiGateway,
        HardwareManager, 
        LedScreenRequestURL,
        GatesClientWebSocket,
     
    ],
    exports:[
        HardwareManager,
        
    ]
})

export class HardwareManagerModule {}