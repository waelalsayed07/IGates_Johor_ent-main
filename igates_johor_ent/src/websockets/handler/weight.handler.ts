import { HttpService } from "@nestjs/axios";
import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { StorageService } from "src/storage.service";
import { DecisionUiGateway } from "../decision-ui.gateway";
import * as https from 'https';
import { firstValueFrom } from 'rxjs';
import { DynamicIndexManager } from "src/hostservices/redis/dynamic-index.manager";

@Injectable()
export class WeightHandler {
    constructor(
        private readonly storage: StorageService,
        private readonly configService:ConfigService,
        private decisionUiGateway: DecisionUiGateway,
        private readonly httpService: HttpService,
        private readonly redisService: DynamicIndexManager,
        
    ) {}
    async kioskCheckMod(){
        let kioskMode;
        try{
        kioskMode = await this.redisService.get("SYSTEM_CONFIG", "KIOSK_MODE") ?? null;
        }catch(ex){
        this.redisService.upsert("SYSTEM_CONFIG", "KIOSK_MODE", {kioskMode: 'ONLINE'});
        kioskMode = await this.redisService.get("SYSTEM_CONFIG", "KIOSK_MODE") 

        }
        
        return kioskMode;
    }
    async process(data: any) {
        console.log("📷 Handling weight:", data);
        let kiosk=await this.kioskCheckMod();
        await this.storage.setItem('WEIGHT',JSON.stringify(data));

        const transactionMemo = this.storage.getItem("TRANSACTION");

        let payload= await this.datahandler(transactionMemo,data);

        console.log(payload)
        try{

            if(payload!=null&&(payload?.transactionId!=null&&payload?.transactionId!=undefined&&payload?.transactionId!="0"))
                await this.callAPI(payload,kiosk);
        }
        catch(ex){
            console.log(ex.message)
        }
        let transactions = JSON.parse(transactionMemo??'{}')
        await this.sendDecisionToWebUi({
            type:"WEIGHT",
            data:{
                plateCode:transactions?.lp_english_letter??'-',
                plateNumber:transactions?.lp_digits??'-',
                weight:data??"0"
            }
        })
        return { status: "ok", type: "Weight", data };
    }

    async datahandler(transactionMemo:string|null,data: any) {
        if (!transactionMemo) return null;

        const transaction = JSON.parse(transactionMemo??"{}");
        let payload={          
            transactionId: transaction?.VEHICLE_ID?.toString()?? "0",
            gateCode: this.configService.get("GATE_NAME"),
            weight: data

        };
        return payload;
        
    }

    private async callAPI(payload: any,kiosk:any) {
        
        console.log(payload);
        if((kiosk?.kioskMode??'ONLINE')=='ONLINE'){

            
            try {
                const agent = new https.Agent({ rejectUnauthorized: false });
        
            const response = await firstValueFrom(
                this.httpService.post(
                    this.configService.get<string>('NFLOW_BASE_URL','')+'/LogGatesTransactions/ProcessWeighingMessage',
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
        }else{
            await this.redisService.upsert(
                'WEIGHT_PAYLOAD',
                `${payload.transactionId}_${payload.gateCode}`,
                payload
            )
        }
    }
    
    // ✅ Dedicated function to emit decision data
    private sendDecisionToWebUi(payload: { type:string,data:{plateNumber: string; plateCode: string,weight:string} }) {
        if (!this.decisionUiGateway?.server) {
        console.warn('⚠️ DecisionUiGateway not initialized yet');
        return;
        }
        this.decisionUiGateway.server.emit('decision-response', payload);
        console.log('📡 Sent decision to WebSocket:', payload);
    }

}
