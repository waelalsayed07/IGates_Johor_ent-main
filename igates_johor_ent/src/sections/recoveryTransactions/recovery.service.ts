/*
https://docs.nestjs.com/providers#services
*/

import { HttpService } from '@nestjs/axios';
import { Injectable } from '@nestjs/common';
import { DynamicIndexManager } from 'src/hostservices/redis/dynamic-index.manager';
import * as https from 'https';
import { firstValueFrom } from 'rxjs';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class RecoveryService {
  constructor(
    private readonly redisService: DynamicIndexManager,
    private readonly httpService: HttpService,
    private configService: ConfigService,
  ) {}
  public async recoveryHandler() {
    const transactions = await this.redisService.getAll('TRANSACTION_PAYLOAD');

    for (const element of transactions) {
      try {
        console.log('transaction : ', element);

        const transaction = await this.transactionAPI(element);
        if (transaction?.skipped ?? false) {
          console.log(`Skipped transaction ${element.aitransactionId}`);
          continue;
        }
        try{
        const qrcode = await this.redisService.get(
          'QRCODE_PAYLOAD',
          `${element.aitransactionId}_${element.gateCode}`,
        );
        if (qrcode) {
          console.log('qrcode : ', qrcode);
          await this.qrCodeAPI(qrcode);
        }
      }catch(ex){
        console.log(`error recovery qr code`,ex)
      }
        const weight = await this.redisService.get(
          'WEIGHT_PAYLOAD',
          `${element.aitransactionId}_${element.gateCode}`,
        );
        try{
        if (weight) {
          console.log('weight : ', weight);
          await this.weightAPI(weight);
        }}
        catch(ex){
          console.log(`weight recovery error`,ex)
        }
      } catch (ex) {
        console.error(`❌ Recovery error:`, ex);
      }
    }
  }

  async transactionAPI(payload: any) {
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
      await this.redisService.remove(
        'TRANSACTION_PAYLOAD',
        `${payload.aitransactionId}_${payload.gateCode}`,
      );
      return { ok: true, skipped: false, reason: '' };
    } catch (error) {
      const apiError = error?.response?.data;
      if (
        apiError?.errors?.some(
          (e) => e.errorMessage === 'THIS_TRANSACTION_ALREADY_EXISTS',
        )
      ) {
        // ✅ Already processed → remove from Redis and skip
        await this.redisService.remove(
          'TRANSACTION_PAYLOAD',
          `${payload.aitransactionId}_${payload.gateCode}`,
        );
        console.log(`TRANSACTION_PAYLOAD remove ${payload.aitransactionId}_${payload.gateCode}`)
        let removedqr=await this.redisService.remove(
          'QRCODE_PAYLOAD',
          `${payload.aitransactionId}_${payload.gateCode}`,
        );
        console.log(`QRCODE_PAYLOAD remove ${removedqr} ${payload.aitransactionId}_${payload.gateCode}`)

        let removedweight=await this.redisService.remove(
          'WEIGHT_PAYLOAD',
          `${payload.aitransactionId}_${payload.gateCode}`,
        );
        console.log(`WEIGHT_PAYLOAD remove ${removedweight} ${payload.aitransactionId}_${payload.gateCode}`)
        return { ok: true, skipped: true, reason: 'Already exists' };
      }
    }
  }
  async qrCodeAPI(payload: any) {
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
      await this.redisService.remove(
        'QRCODE_PAYLOAD',
        `${payload.transactionId}_${payload.gateCode}`,
      );
      return response.data;
    } catch (error) {
      console.error(
        '❌ API call failed:',
        error?.response?.data || error.message,
      );
      throw error;
    }
  }
  async weightAPI(payload: any) {
    try {
      const agent = new https.Agent({ rejectUnauthorized: false });

      const response = await firstValueFrom(
        this.httpService.post(
          this.configService.get<string>('NFLOW_BASE_URL', '') +
            '/LogGatesTransactions/ProcessWeighingMessage',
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
      await this.redisService.remove(
        'WEIGHT_PAYLOAD',
        `${payload.transactionId}_${payload.gateCode}`,
      );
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
