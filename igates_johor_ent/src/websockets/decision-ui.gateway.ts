import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  MessageBody,
  OnGatewayInit,
  OnGatewayConnection,
  OnGatewayDisconnect
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';

@WebSocketGateway({
  namespace: '/decision-ui', // 👈 socket.io namespace
  port: 9091,
  cors: {
    origin: '*', // or put your frontend origin here
  },
})
export class DecisionUiGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server: Server;

  afterInit(server: Server) {
    console.log('🚀 Decision UI WebSocket initialized');
  }

  handleConnection(client: Socket) {
    console.log(`✅ Decision UI Client connected: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    console.log(`❌ Decision UI Client disconnected: ${client.id}`);
  }

  // Example listener for events
  @SubscribeMessage('decision-event')
  handleDecisionEvent(@MessageBody() data: any) {
    console.log('📥 Decision UI received event:', data);

    // broadcast back to all clients
    this.server.emit('decision-response', {
      message: 'Decision processed',
      data,
    });
  }
}
