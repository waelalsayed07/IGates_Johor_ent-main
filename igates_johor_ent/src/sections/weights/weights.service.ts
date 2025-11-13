import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import WebSocket from 'ws'; // 👈 use native ws client

@Injectable()
export class WeightsService implements OnModuleInit, OnModuleDestroy {
  private socket: WebSocket;
  private wsUrl: string;

  constructor(private readonly configService: ConfigService) {}

  onModuleInit() {
    this.wsUrl = this.configService.get<string>('WEBSOCKET_URL') + '/transactions';
    console.log(`🔌 Connecting to WebSocket: ${this.wsUrl}`);

    this.socket = new WebSocket(this.wsUrl);

    this.socket.on('open', () => {
      console.log('✅ Connected to WebSocket server [Weight]');
    });

    this.socket.on('close', () => {
      console.log('❌ Disconnected from WebSocket server [Weight]');
    });

    this.socket.on('error', (err) => {
      console.error('⚠️ WebSocket connection error [Weight]:', err.message);
    });

    
  }

  onModuleDestroy() {
    if (this.socket) {
      this.socket.close();
    }
  }

  // async sendToWebSocket(data: any) {
  //   const message = this.dataHandler(data);

  //   if (this.socket && this.socket.readyState === WebSocket.OPEN) {
  //     this.socket.send(JSON.stringify(message));
  //     console.log('📤 Sent message to WebSocket:', message);
  //   } else {
  //     console.warn('⚠️ WebSocket not connected. Could not send:', message);
  //   }
  // }

  private dataHandler(data: any) {
    return {
      Type: 'Weight',
      data,
    };
  }
}
