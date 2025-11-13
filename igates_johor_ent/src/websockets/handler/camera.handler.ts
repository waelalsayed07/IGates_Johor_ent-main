import { Injectable } from "@nestjs/common";
import { GatesClientWebSocket } from "../gates-client.gateway";
import { ConfigService } from "@nestjs/config";
import * as https from 'https';
import { firstValueFrom } from 'rxjs';
import { HttpService } from "@nestjs/axios";

// camera.handler.ts
@Injectable()
export class CameraHandler {
    constructor(
        private readonly gatesClientWs: GatesClientWebSocket,
        private readonly configService:ConfigService,
        private readonly httpService: HttpService,
        
    ) {}

    async process(data: any) {
        console.log("📷 Handling Camera:", data);
        // do camera-specific logic
        let dataWebSocket=this.dataHandler(data);
        await this.callAPI(dataWebSocket);
        return { status: "ok", type: "Camera", data };
    }
    async dataHandler(data:any){
        let result={
            type:'Camera',
            data:data
        }
        return result;
    }
    async callAPI(data){

        const payload = {
            gateCode: this.configService.get<string>('GATE_NAME',''),
            type:data=='ON'?'AIconnect':'AIDisconnect',
            status:data=='ON'?'true':'false'
        };

        console.log(payload);

        try {
            const agent = new https.Agent({ rejectUnauthorized: false });

        const response = await firstValueFrom(
            this.httpService.post(
                this.configService.get<string>('NFLOW_BASE_URL','')+'/GatesHub/SendStatusToGate',
                payload,
                {
                    headers: {
                    'Content-Type': 'application/json-patch+json',
                    Accept: '*/*',
                    },
                    httpsAgent: agent, // ✅ skip SSL verification

                },
            ),
        );

        return response.data
        } catch (error) {
        console.error('❌ API call failed:', error?.response?.data || error.message);
        throw error;
        }
    }
    async publishMessageToWebSocket(data){

        await this.gatesClientWs.publish(this.configService.get<string>("WEBSOCKET_CHANNEL")??'', data);

    }
}