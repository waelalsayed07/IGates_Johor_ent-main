import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
// import {
//   SearchCondition,
// } from 'src/hostservices/redis/redis.service';
import { StorageService } from 'src/storage.service';
import { DecisionUiGateway } from '../decision-ui.gateway';
import { firstValueFrom } from 'rxjs';
import * as https from 'https';
import { HttpService } from '@nestjs/axios';
import {
  DynamicIndexManager,
  SearchCondition,
} from 'src/hostservices/redis/dynamic-index.manager';
import { MessageHandlerService } from 'src/hostservices/kafka/messagehandler.service';

@Injectable()
export class QrCodeHandler {
  constructor(
    private readonly storage: StorageService,
    private readonly configService: ConfigService,
    private readonly redisService: DynamicIndexManager,
    private decisionUiGateway: DecisionUiGateway,
    private readonly httpService: HttpService,
    private readonly messageHandlerService: MessageHandlerService,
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
  async process(data: string) {
    console.log('📷 Handling QR:', data);
    let kiosk = await this.kioskCheckMod();

    let weight = await this.storage.getItem('WEIGHT') ?? '';
    console.log(`weight in qr ${weight}`)
    if (weight.length <= 0) {
      
      await this.messageHandlerService.handleManualWeight();
      console.log(`end call weight from qrcode`)
    }

    let driverCode = await this.extractDriverCode(data);
    let transaction = await this.storage.getItem('TRANSACTION');
    let payload: any;
    if (transaction != null) {
      console.log('driverCode : ', driverCode);
      let result;
      try {
        result = await this.checkBusinessValidation(driverCode, transaction);
        let qrTransactionInfo = driverCode?.split(',');
        driverCode = qrTransactionInfo?.[0] ?? '';

        payload = await this.dataHandler(driverCode, result, transaction);
        if (
          payload?.transactionId &&
          payload?.transactionId !== '0' &&
          payload?.transactionId !== 0
        ) {
          // get last stored driver code
          const lastDriverCode = (await this.storage.getItem('DRIVERCODE')) ?? '';

          // compare clean driver document number only
          const currentDriverCode = payload?.driverDocumentNumber ?? '';

          if (currentDriverCode && currentDriverCode !== lastDriverCode) {
            console.log(`👤 Driver changed from ${lastDriverCode} → ${currentDriverCode}`);
            await this.callAPI(payload, kiosk);

            // update stored code to prevent duplicate API calls
            await this.storage.setItem('DRIVERCODE', currentDriverCode);
          } else {
            console.log(`ℹ️ Same driver code (${currentDriverCode}) — skipping API call.`);
          }
        }
      } catch (ex) {
        console.log(ex.message);
        result = { Decision: '', PermitInfo: null };
        await this.storage.setItem('DRIVERCODE', data);

      }


      let transactions = JSON.parse(transaction ?? '{}');

      await this.sendDecisionToWebUi({
        type: 'QR_SCANNED',
        data: {
          plateCode: transactions?.lp_english_letter ?? '-',
          plateNumber: transactions?.lp_digits ?? '-',
          decision: '',
          driverName: payload?.driverName ?? ""
        },
      });
    }

    return {
      status: 'ok',
      type: 'QR',
      raw: data,
    };
  }
  async extractDriverCode(data: string | null) {
    // extractDriverCode

    return data;
  }
  async checkBusinessValidation(
    driverCodes: string | null,
    transaction: string | null,
  ) {
    if (!transaction) return null;

    let transactionInfo: any;
    try {
      transactionInfo = JSON.parse(transaction);
    } catch (e) {
      console.error('❌ Invalid transaction JSON', e);
      return null;
    }
    let qrTransactionInfo = driverCodes?.split(',');
    let driverCode = qrTransactionInfo?.[0] ?? '';

    const storedPermit = this.storage.getItem('PERMIT');
    let permitObj = storedPermit ? JSON.parse(storedPermit) : null;

    let data: any;
    console.log(`storedPermit`, storedPermit)
    console.log(`driverCode ${driverCode}`);
    console.log(permitObj?.DriverDocumentNumber);
    console.log(permitObj?.DriverDocumentNumber == driverCode);
    console.log(`qrTransactionInfo`, qrTransactionInfo)
    if (!permitObj) {
      data = {
        Decision: 'NOT_PERMITTED',
        PermitInfo: null,
        Reason: 'NO_PERMITTED_FOUND_FOR_TRUCK',
        IsAutomaticQRReading:
          (qrTransactionInfo?.length ?? 0) > 1 ? false : true,
      };
    } else if ((permitObj?.DriverDocumentNumber ?? '') == driverCode) {
      data = {
        Decision: 'PERMITTED',
        PermitInfo: permitObj,
        IsAutomaticQRReading:
          (qrTransactionInfo?.length ?? 0) > 1 ? false : true,
      };
    } else {
      data = {
        Decision: 'NOT_PERMITTED',
        PermitInfo: null,
        Reason: 'DRIVER_NOT_AUTHORIZED',
        IsAutomaticQRReading:
          (qrTransactionInfo?.length ?? 0) > 1 ? false : true,
      };
    }

    return data; // return first matching permit or null
  }

  async dataHandler(
    driverCode: string | null,
    result,
    transaction: string | null,
  ) {
    let transactionInfo = JSON.parse(transaction ?? '{}');
    let permitInfo = result?.PermitInfo;
    let data = {
      transactionId: transactionInfo?.VEHICLE_ID?.toString() ?? '0',
      gateCode: this.configService.get('GATE_NAME'),
      decision: result?.Decision ?? '',
      rejectReasons: result?.Reason ?? '',
      permitNumber: permitInfo?.PermitNumber ?? '',
      permitStatus: permitInfo?.StatusCode ?? '',
      permitId: permitInfo?.Id ?? 0,
      driverDocumentNumber: driverCode,
      driverName: permitInfo?.DriverName ?? '',
      IsAutomaticQRReading: result?.IsAutomaticQRReading ?? true,
    };
    return data;
  }

  private async callAPI(payload: any, kiosk: any) {
    console.log(payload);
    if ((kiosk?.kioskMode ?? 'ONLINE') == 'ONLINE') {
      try {
        const agent = new https.Agent({ rejectUnauthorized: false });

        const response = await firstValueFrom(
          this.httpService.post(
            this.configService.get<string>('NFLOW_BASE_URL', '') +
            '/LogGatesTransactions/ProcessQRCodeMessage',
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
        'QRCODE_PAYLOAD',
        `${payload.transactionId}_${payload.gateCode}`,
        payload,
      );
      let data = {
        EntityName: 'IGatesTransactions',
        EntityData: payload?.decision,
        EntityAction: 'UpdateDecisionPermittedTransaction',
      };
      this.messageHandlerService.handler(data);
    }
  }

  // ✅ Dedicated function to emit decision data
  private sendDecisionToWebUi(payload: {
    type: string;
    data: { plateNumber: string; plateCode: string; decision: string; driverName: string };
  }) {
    if (!this.decisionUiGateway?.server) {
      console.warn('⚠️ DecisionUiGateway not initialized yet');
      return;
    }
    this.decisionUiGateway.server.emit('decision-response', payload);
    console.log('📡 Sent decision to WebSocket:', payload);
  }
  private sleep(ms: number) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
