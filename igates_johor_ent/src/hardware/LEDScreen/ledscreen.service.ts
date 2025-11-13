import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import * as https from 'https';
import { LedScreenRequestURL } from './ledscreenRequestsURL';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class LedScreenService {

  constructor(
    private readonly httpService: HttpService,
    private readonly ledScreenRequestURL: LedScreenRequestURL,
    private readonly configService:ConfigService
  ) {}

  async showMessageOnScreen(htmlText: string) {
    const payload = await this.ledScreenRequestURL.sentHtmltext(htmlText);
    return this.callApi(`command/${this.configService.get("SCREEN_ID")}`, payload);
  }

  async showLogoOnScreen() {
    const payload = await this.ledScreenRequestURL.showLogoOnScreen();
    return this.callApi(`command/${this.configService.get("SCREEN_ID")}`, payload);
  }

  private async callApi(path: string, payload: any) {
    try {
      const url = `${this.configService.get("SCREEN_BASE_URL")}${path}`;
      console.log('➡️ Sending to LED:', url, payload);

      const agent = new https.Agent({ rejectUnauthorized: false });

      const response = await firstValueFrom(
        this.httpService.post(url, payload, {
          headers: {
            'Content-Type': 'application/json',
          },
          httpsAgent: agent, // skip SSL if self-signed
        })
      );

      console.log('✅ LED Response:', response.data);
      return response.data;
    } catch (error) {
      console.error('❌ LED API call failed:', error?.response?.data || error.message);
      throw error;
    }
  }
}
