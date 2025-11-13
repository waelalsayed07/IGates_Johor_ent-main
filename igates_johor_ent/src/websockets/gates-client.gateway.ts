import { Injectable, OnModuleInit } from '@nestjs/common';
import * as signalR from '@microsoft/signalr';
import 'ws';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class GatesClientWebSocket implements OnModuleInit {
  private hubConnection: signalR.HubConnection;

  constructor(private readonly configService: ConfigService) {}

  async onModuleInit() {
    // Ignore SSL errors (optional, for testing)
    process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";

    this.hubConnection = new signalR.HubConnectionBuilder()
      .withUrl(this.configService.get<string>('WS_CLIENT_URL') ?? '', {
        transport: signalR.HttpTransportType.WebSockets,
        skipNegotiation: false,
      })
      .withAutomaticReconnect()
      .build();

    // Listen to server messages
    this.hubConnection.on('ReceiveMessage', (message) => {
      console.log('📩 Message from server:', message);
    });

    try {
      await this.hubConnection.start();
      console.log('✅ Connected to SignalR Hub');
    } catch (err) {
      console.error('❌ SignalR connection failed:', err);
    }
  }


  /**
   * Publish (send) message to hub method
   * @param channel The hub method name to call
   * @param payload The data to send
   */
  async publish(channel: string, payload: any) {
    if (!this.hubConnection || this.hubConnection.state !== signalR.HubConnectionState.Connected) {
      console.error('⚠️ Cannot publish, not connected to hub.');
      return;
    }

    try {
      await this.hubConnection.invoke(channel, 'KHB_ENT1',payload.type,payload.data); // or send() if fire-and-forget
      console.log(`✅ Published to ${channel}:`, payload);
    } catch (err) {
      console.error(`❌ Failed to publish to ${channel}:`, err);
    }
  }
}
