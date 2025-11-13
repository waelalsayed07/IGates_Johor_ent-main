import { Injectable } from '@nestjs/common';
import { RedisService } from 'src/hostservices/redis/redis.service';

import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { ConfigService } from '@nestjs/config';
import * as https from 'https';
import { DecisionUiGateway } from '../decision-ui.gateway';
import { StorageService } from 'src/storage.service';
import { HardwareManager } from 'src/hardware/manager/hardwareManager.service';
import { LedScreenService } from 'src/hardware/LEDScreen/ledscreen.service';
import {
  DynamicIndexManager,
  SearchCondition,
} from 'src/hostservices/redis/dynamic-index.manager';
import { resolveSoa } from 'dns';
import { LedScreenModule } from 'src/hardware/LEDScreen/ledscreen.module';

@Injectable()
export class TransactionHandler {
  constructor(
    private readonly httpService: HttpService,
    private configService: ConfigService,
    private decisionUiGateway: DecisionUiGateway,
    private readonly storage: StorageService,
    private readonly hardwareManager: HardwareManager,
    private readonly redisService: DynamicIndexManager,
  ) { }
  async kioskCheckMod() {
    let kioskMode;
    try {
      kioskMode =
        (await this.redisService.get('SYSTEM_CONFIG', 'KIOSK_MODE')) ?? null;
    } catch (ex) {
      this.redisService.upsert('SYSTEM_CONFIG', 'KIOSK_MODE', {
        kioskMode: 'ONLINE',
      });
      kioskMode = await this.redisService.get('SYSTEM_CONFIG', 'KIOSK_MODE');
    }

    return kioskMode;
  }

  async sendDirectionToPLC() {
    // await this.hardwareManager.writeCoil("EXIT_LOOP",true,false);
    // console.log('EXIT_LOOP ENABLED.....');
    // this coil to send direction to plc
    await this.hardwareManager.writeCoil('DIRECTION_ENTRY_COIL', true, false);
    console.log('DIRECTION_ENTRY_COIL ENABLED.....');
    //************************************/
  }

  async process(data: any) {
    console.log('💸 Handling Transaction:', data);
    let kiosk = await this.kioskCheckMod();
    console.log(kiosk.kioskMode);
    if (
      (
        data.lp_digits == null ||
        data.lp_digits == '' ||
        data.lp_digits == undefined
      )
      &&
      (data?.isManualTransaction??false)==false

    ) {
      console.log(`transaction is ignore: `, data);
      return;

    }
    // try {
    //   let dataChecked = await this.checkHasTransaction();
    //   console.log(`dataChecked : `, dataChecked);
    //   if (dataChecked.hasTransaction) {
    //     console.log(`Transaction Ignore`, data);
    //     return;
    //   }
    // } catch (ex) {}

    await this.hardwareManager.startAutoRead();
    // await this.sendDirectionToPLC();
    //

    this.storage.setItem('TRANSACTION', JSON.stringify(data));
    let result: any;
    try {
      result = await this.checkBusinessValidation(data);
    } catch (ex) {
      console.log(ex);
      result = data;
    }

    try {
      await this.callAPI(result, kiosk);
    } catch (ex) {
      console.log(ex.message);
    }
    // Send decision to WebSocket using dedicated function
    this.sendDecisionToWebUi({
      type: 'Transaction',
      data: {
        plateNumber: data.lp_digits ?? '',
        plateCode: data.lp_english_letter ?? '',
      },
    });

    return { status: 'ok', type: 'Transaction', data };
  }

  async checkBusinessValidation(transaction: string | null) {
    if (!transaction) return null;

    let transactionInfo: any;
    try {
      transactionInfo = transaction;
    } catch (e) {
      console.error('❌ Invalid transaction JSON', e);
      return null;
    }

    if (transactionInfo?.isManualTransaction ?? false) {
      let data = {
        ...transactionInfo,
        Decision: '',
        Reason: '',
        PermitInfo: null,
        isManualTransaction: transactionInfo?.isManualTransaction ?? false,
        assignedUserIdManual: `${transactionInfo?.assignedUserIdManual ?? 0}`,
      };
      return data;
    }
    const lp_english_letter = !transactionInfo?.lp_english_letter
      ? null
      : transactionInfo.lp_english_letter;

    const filter: SearchCondition[] = [
      {
        field: 'TruckPlateNumber',
        value: `${transactionInfo?.lp_digits}`,
        operator: 'AND',
      },
      lp_english_letter
        ? {
          field: 'TruckPlateCode',
          value: `${lp_english_letter.trim().toUpperCase()}`,
          operator: 'AND',
        }
        : null,
    ].filter(Boolean) as SearchCondition[];
    let permitsResult: any[] = []
    try {
      permitsResult = await this.redisService.search(
        this.configService.get('PERMITS_REDIS_INDEX') ?? '',
        filter,
      );
    } catch (ex) {
      console.log(`Error index ex : `, ex)
    }


    console.log(permitsResult);

    const permitIn = permitsResult.filter(
      (e: any) => e.StatusCode == 'TOWARD_WEIGHING_IN',
    );

    let decision = 'NOT_PERMITTED';
    let reason = 'NO_PERMITTED_FOUND_FOR_TRUCK';
    let permit: any | null;

    if (permitIn.length > 0) {
      decision = '';
      reason = '';
      permit = permitIn[0];
    }

    this.storage.setItem('PERMIT', JSON.stringify(permit));

    let data = {
      ...transactionInfo,
      Decision: decision,
      Reason: reason,
      PermitInfo: permitIn.length > 0 ? permitIn[0] : null,
      isManualTransaction: transactionInfo?.isManualTransaction ?? false,
      assignedUserIdManual: `${transactionInfo?.assignedUserIdManual ?? 0}`,
    };

    return data; // return first matching permit or null
  }

  private async callAPI(data: any, kiosk: any) {
    const payload = {
      aitransactionId: data?.VEHICLE_ID?.toString() ?? '0',
      transactionImage1:
        data.image_path?.replace(
          './',
          this.configService.get('IMAGE_URL') + 'client/',
        ) ?? '', //data.image_path ?? "",
      fleetTypeAI: data.VEHICLE_TYPE ?? '',
      creationDateAI: data.VEHICLE_TS?.toString() ?? new Date().toISOString(),
      plateNumberAI: data.lp_digits ?? '',
      plateCodeArAI: data.lp_arabic_letter ?? '',
      plateCodeEnAI: data.lp_english_letter ?? '',
      lpCountry: data.lp_country ?? '',
      gateCode:
        data.gateCode ??
        data.gate_name ??
        this.configService.get<string>('GATE_NAME', ''),
      permitId: data?.PermitInfo?.Id ?? 0,
      permitStatus: data?.PermitInfo?.StatusCode ?? '',
      permitNumber: data?.PermitInfo?.PermitNumber ?? '',
      driverDocumentNumber: data?.PermitInfo?.DriverDocumentNumber ?? '',
      nodeMode: kiosk?.kioskMode ?? 'ONLINE',
      decision: data?.Decision ?? '',
      rejectReasons: data?.Reason ?? '',
      isManualTransaction: data?.isManualTransaction ?? false,
      assignedUserIdManual: `${data.assignedUserIdManual ?? 0}`,
    };

    console.log(payload);
    console.log((kiosk?.kioskMode ?? 'ONLINE') == 'ONLINE')
    if ((kiosk?.kioskMode ?? 'ONLINE') == 'ONLINE') {
      try {
        const agent = new https.Agent({ rejectUnauthorized: false });

        const response = await firstValueFrom(
          this.httpService.post(
            this.configService.get<string>('NFLOW_BASE_URL', '') +
            '/LogGatesTransactions/ProcessGateTransaction',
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
        console.log(response.data)
        return response.data;
      } catch (error) {
        console.error(
          '❌ API call failed:',
          error?.response?.data || error.message,
        );
        throw error;
      }
    } else {
      await this.redisService.upsert(
        'TRANSACTION_PAYLOAD',
        `${payload.aitransactionId}_${payload.gateCode}`,
        payload,
      );
    }
  }

  async checkHasTransaction(): Promise<any> {
    const url = this.configService.get('INTEGRATION_KOISK_URL') ?? '';
    try {
      const response = await firstValueFrom(this.httpService.get(url));
      return response.data; // { hasTransaction: true/false }
    } catch (error) {
      throw new Error(
        `API call failed checkHasTransaction: ${error.response?.status} - ${error.response?.data}`,
      );
    }
  }

  // ✅ Dedicated function to emit decision data
  private sendDecisionToWebUi(payload: {
    type: string;
    data: { plateNumber: string; plateCode: string };
  }) {
    if (!this.decisionUiGateway?.server) {
      console.warn('⚠️ DecisionUiGateway not initialized yet');
      return;
    }
    this.decisionUiGateway.server.emit('decision-response', payload);
    console.log('📡 Sent decision to WebSocket:', payload);
  }
}
