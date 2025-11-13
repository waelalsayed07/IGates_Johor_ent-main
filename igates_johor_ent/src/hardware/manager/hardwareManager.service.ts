import { Injectable, OnModuleInit } from "@nestjs/common";
import { PLC } from "../plcHardware/plc.service";
import { ConfigService } from "@nestjs/config";
import { LedScreenService } from '../LEDScreen/ledscreen.service';
import { isBoolean } from "class-validator";
import { StorageService } from "src/storage.service";
import { WeighbridgeService } from "../weighbridge.service";
import { DecisionUiGateway } from "src/websockets/decision-ui.gateway";
import WebSocket from 'ws';
import { firstValueFrom } from "rxjs";
import * as https from 'https';
import { HttpService } from "@nestjs/axios";


@Injectable() // 👈 Add this
export  class HardwareManager implements OnModuleInit{ 
    private previousStates: Record<string, number> = {};
    private coilsToRead:string[]=[]
    private  autoReadInterval?: NodeJS.Timeout;
    private socket: WebSocket | null = null;
    
    constructor(
        private readonly httpService: HttpService,

        private readonly plc:PLC,
        private readonly configService:ConfigService,
        private readonly ledScreenService:LedScreenService,
        private readonly storage: StorageService,
        private readonly weighbridgeService:WeighbridgeService,
        // private readonly transactionsWebSocket:TransactionsWebSocket,
        private decisionUiGateway: DecisionUiGateway,
        
    
    ){  
    }
    async onModuleInit() {
        await this.plc.connect();
        let coil:string= this.configService.get("COILS_TO_READ")??'';
        this.coilsToRead=coil.split(',')

        
    }
    async readCoil(coilName:string,mode:string='Coil'){
        if (mode.toUpperCase()=='COIL'){
            
        }
        switch(coilName){
            case 'STOP_AT_KIOSK':
                let stopAtKioskStatus=
                (mode.toUpperCase()=='COIL')?
                    await this.plc.readCoil(this.configService.get('STOP_AT_KIOSK')??0,1)
                    :
                    await this.plc.readDiscreteInput(this.configService.get('STOP_AT_KIOSK')??0)
                stopAtKioskStatus=(isBoolean(stopAtKioskStatus)&&stopAtKioskStatus==true)?1:0;
                
                if(await this.checkInputStateChange('STOP_AT_KIOSK',stopAtKioskStatus)){
                    console.log('ehab')
                    await this.stopAtKioskHandler(stopAtKioskStatus)
                }
                console.log('Stop At Kiosk handler finished')
                
                break;
            case 'WEIGHING_PROCESS':
                let weighingProcessStatus=
                (mode.toUpperCase()=='COIL')?
                    await this.plc.readCoil(this.configService.get('WEIGHING_PROCESS')??0,1)
                    :
                    await this.plc.readDiscreteInput(this.configService.get('WEIGHING_PROCESS')??0)
                weighingProcessStatus=(isBoolean(weighingProcessStatus)&&weighingProcessStatus==true)?1:0;
                
                if(await this.checkInputStateChange('WEIGHING_PROCESS',weighingProcessStatus)){
                    await this.weighingProcessHandler(weighingProcessStatus)
                }
                console.log('Weighing process handler finished')
                break;
            case 'SLOWLY_REVERSE':
                let slowlyReverseStatus=
                (mode.toUpperCase()=='COIL')?
                    await this.plc.readCoil(this.configService.get('SLOWLY_REVERSE')??0,1)
                    :
                    await this.plc.readDiscreteInput(this.configService.get('SLOWLY_REVERSE')??0)
                slowlyReverseStatus=(isBoolean(slowlyReverseStatus)&&slowlyReverseStatus==true)?1:0;
                if(await this.checkInputStateChange('SLOWLY_REVERSE',slowlyReverseStatus)){
                    await this.slowlyReverseHandler(slowlyReverseStatus)
                }
                console.log('Slowly Reverse handler finished')

                break;
            case 'RESET_LANE':
                let ResetLaneStatus=
                (mode.toUpperCase()=='COIL')?
                    await this.plc.readCoil(this.configService.get('RESET_LANE')??0,1)
                    :
                    await this.plc.readDiscreteInput(this.configService.get('RESET_LANE')??0)
                ResetLaneStatus=(isBoolean(ResetLaneStatus)&&ResetLaneStatus==true)?1:0;
                if(await this.checkInputStateChange('RESET_LANE',ResetLaneStatus)){
                    await this.resetLaneHandler(ResetLaneStatus)
                }
                console.log('RESET_LANE handler finished')

                break;
        }
    }
    async writeCoil(coilName:string,coilStatus:boolean,writeWithReset:boolean=true, delay: number=3000){
        let address = this.configService.get(coilName);
        console.log(`address :  ${address}`)
        if(address.length<=0)return;
        // turn on coil
        await this.plc.writeCoil(address, coilStatus);
        // turn off coil 
        if (writeWithReset){
            setTimeout(async () => {
            await this.plc.writeCoil(address, false);
            }, delay);
        }
    
    }
    async resetCoils(coilsName:string[]){
        for(let coilName of coilsName){
            await this.writeCoil(coilName,false,false)
        }
        
    }
    
    /** Auto read all configured read-mode coils + inputs */
    public async startAutoRead() {
        if(!this.plcIsConnect()){
            await this.plc.connect();
        }         
         if (this.autoReadInterval) {
            console.warn("⚠️ AutoRead is already running, skipping start");
            return;
        }

  

        console.log(`Start Auto Read`);

        this.autoReadInterval=setInterval(async () => {
        // 1) Read coils that are in "read" mode
        for (const name of (this.coilsToRead)) {
            try {
                const statusArr = await this.readCoil(
                    name
                );

            } catch (err) {
                console.error(
                `❌ Error reading coil [${name}] `,
                err,
                );
            }
            
        }

        }, 1000);
    }
    public plcIsConnect():boolean{
        console.log(this.plc.connected)
        return this.plc.connected;
    }
    public stopAutoRead() {
        if (this.autoReadInterval) {

            clearInterval(this.autoReadInterval);
            this.autoReadInterval = undefined;
            setTimeout(async()=>{await this.plc.disconnect();
            },5000)
        }
    }

    //     public async stopAutoRead(): Promise<void> {
    // // Conditionally clear the auto-read interval
    //     if (this.autoReadInterval) {
    //         clearInterval(this.autoReadInterval);
    //         this.autoReadInterval = undefined;
    //     }

    // // Immediately disconnect from PLC
    //     try {
    //         await this.plc.disconnect();
    //     } catch (error) {
    //         console.error('PLC disconnect failed:', error);
    //         // Optionally rethrow or handle based on your flow
    //     }
    // }

    private async checkInputStateChange(
        name: string,
        status: number,
    ): Promise<number> {
        let prev = this.previousStates[name];

        console.log(`Prev: ${prev}, Current: ${status}, Name: ${name}`);

        let triggered = 0;
        if(prev==undefined){
            prev=0;
        }
        // Fire only when 0 → 1
        if (prev !== undefined && prev === 0 && status === 1) {
            console.log(
            `⚡ Coil ${name} (${this.configService.get(name)}) activated (0 → 1)`
            );
            triggered = 1;
        }

        // Update state
        this.previousStates[name] = status;

        return triggered; // 1 only once at rising edge, otherwise 0
    }

    async stopAtKioskHandler(status?: number) {
        if(status==1){
        await this.ledScreenService.showMessageOnScreen(`Please Stop at kiosk <br> and wait`);
        }
    }

    async weighingProcessHandler(status?: number) {
        if(status){
            let weight= await this.weighbridgeService.readWeight();
            await this.storage.setItem('WEIGHT',JSON.stringify(weight));

            //call websoc
            await this.sentToWebsocket("Weight", { weight });
            await this.ledScreenService.showMessageOnScreen(`Done <br> Weight  is <br> ${weight}`);


        }
    }
    
    async slowlyReverseHandler(status?: number) {
        if(status){
        let weight=await this.storage.getItem('WEIGHT')??'';
        console.log(`weight ${weight}`)
        if(weight.length<=0){
            console.log('YES')
            await this.ledScreenService.showMessageOnScreen(`Slowly Reversing`);
        }
        }
    
    }

    async resetLaneHandler(status:number,isResetCol:boolean=false){
        if (status){
            // this coil to reset direction for PLC
            // await this.writeCoil("DIRECTION_ENTRY_COIL",false,false);
            // console.log('DIRECTION_ENTRY_COIL DISABLED......');
            this.storage.removeItem('DRIVERCODE')
            this.storage.removeItem('WEIGHT');
            this.storage.removeItem('TRANSACTION')
            this.storage.removeItem('PERMIT')
            if(isResetCol){
                await this.writeCoil("EXIT_LOOP",true,true,5000);
            }
            await this.stopAutoRead()
            // Send decision to WebSocket using dedicated function
            
            try{
                await this.ledScreenService.showLogoOnScreen();
            }catch(ex){
                console.log(`error on led screen: ${ex}`)
            }
            try{
                await this.callAPI()
            }catch(ex){
                console.log(`error on cancel transaction: `,ex)

            }
        }

    }
    
    public async disconnectToPLC(){
        this.stopAutoRead()

    }
    // ✅ Dedicated function to emit decision data
    private sendDecisionToWebUi(payload: { type:string,data:{} }) {
        if (!this.decisionUiGateway?.server) {
            console.warn('⚠️ DecisionUiGateway not initialized yet');
            return;
        }
        this.decisionUiGateway.server.emit('decision-response', payload);
        console.log('📡 Sent decision to WebSocket:', payload);
    }


    private async connect(): Promise<WebSocket> {
    return new Promise((resolve, reject) => {
      if (this.socket && this.socket.readyState === WebSocket.OPEN) {
        return resolve(this.socket);
      }

      this.socket = new WebSocket(this.configService.get('WEBSOCKET_URL')+'/transactions');

      this.socket.on('open', () => {
        console.log('✅ Connected to WebSocket');
        resolve(this.socket!);
      });

      this.socket.on('error', (err) => {
        console.error('❌ WebSocket error:', err);
        reject(err);
      });
    });
  }

  async sentToWebsocket(type: string, data: any) {
    try {
      const ws = await this.connect();

      const payload = {
        Type: type,
        data:data?.weight??0,
      };

      ws.send(JSON.stringify(payload));
      console.log('📡 Sent:', payload);
      ws.close(); // close after sending

    } catch (err) {
      console.error('Failed to send WebSocket message:', err);
    }
  }
  async callAPI(){
    try {
        const agent = new https.Agent({ rejectUnauthorized: false });

        const response = await firstValueFrom(
          this.httpService.post(
            this.configService.get<string>('NFLOW_BASE_URL', '') +
              '/LogGatesTransactions/CancelAllCachedTransactions',
            {
              headers: {
                'Content-Type': 'application/json-patch+json',
                Accept: '*/*',
              },
              httpsAgent: agent, // ✅ skip SSL verification
            },
          ),
        );
        console.log(response.data)
        return response.data;
      } catch (error) {
        console.error(
          '❌ API call failed:',
          error?.response?.data || error.message,
        );
        throw error;
      }
  }

}