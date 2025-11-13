/*
https://docs.nestjs.com/providers#services
*/

import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import WebSocket from 'ws'; // 👈 use native ws client
import { firstValueFrom } from 'rxjs';
import * as https from 'https';
import { HttpService } from '@nestjs/axios';

@Injectable()
export class TransactionsService {
  private socket: WebSocket;
  private wsUrl: string;

  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService) { }

  async connectToWebsocket(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.wsUrl =
        this.configService.get<string>('WEBSOCKET_URL') + '/transactions';
      console.log(`🔌 Connecting to WebSocket: ${this.wsUrl}`);

      this.socket = new WebSocket(this.wsUrl);

      this.socket.on('open', () => {
        console.log('✅ Connected to WebSocket server [Weight]');
        resolve();
      });

      this.socket.on('close', () => {
        console.log('❌ Disconnected from WebSocket server [Weight]');
      });

      this.socket.on('error', (err) => {
        console.error('⚠️ WebSocket connection error [Weight]:', err.message);
        reject(err);
      });
    });
  }

  async disconnectToWebsocket() {
    if (this.socket) {
      this.socket.close();
    }
  }

  async sendToWebSocket(data: any) {
    const message = data;

    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify(message));
      console.log('📤 Sent message to WebSocket:', message);
    } else {
      console.warn('⚠️ WebSocket not connected. Could not send:', message);
    }
  }

  async manualTransaction(assignedUserIdManual, gateCode) {
    await this.connectToWebsocket();
    let data = this.dataHandler(assignedUserIdManual, gateCode);
    await this.sendToWebSocket(data);
    await this.disconnectToWebsocket();
  }
  async manualQrCode(data) {
    console.log('QR Code ', data);
    await this.connectToWebsocket();
    let payload = this.dataQrCodeHandler(data);
    await this.sendToWebSocket(payload);
    await this.disconnectToWebsocket();
  }
  private generateVehicleId(): string {
    const now = new Date();
    const year = String(now.getFullYear()).slice(-2); // ✅ last 2 digits
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const randomDigits = Math.floor(10000 + Math.random() * 90000); // ensures 5 digits

    return `M${year}${month}${day}${randomDigits}`;
  }

  private dataHandler(assignedUserIdManual: string, gateCode: string) {
    return {
      Type: 'Transaction',
      data: {
        VEHICLE_ID: this.generateVehicleId(), // ✅ 2-digit year ID
        image_path: '',
        VEHICLE_TYPE: '',
        VEHICLE_TS: new Date().toISOString(),
        lp_digits: '',
        lp_arabic_letter: '',
        lp_english_letter: '',
        lp_country: '',
        gate_name: gateCode,
        isManualTransaction: true,
        assignedUserIdManual: assignedUserIdManual
      },
    };
  }
  private dataQrCodeHandler(data) {
    return {
      Type: 'QrCode',
      data: `${data},false`,
    };
  }
  async callResetAPI() {

    const payload = {
      gateCode: this.configService.get<string>('GATE_NAME', ''),
      type: 'ResetTransaction' ,
      status: ''
    };

    console.log(payload);

    try {
      const agent = new https.Agent({ rejectUnauthorized: false });

      const response = await firstValueFrom(
        this.httpService.post(
          this.configService.get<string>('NFLOW_BASE_URL', '') + '/GatesHub/SendStatusToGate',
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
}
