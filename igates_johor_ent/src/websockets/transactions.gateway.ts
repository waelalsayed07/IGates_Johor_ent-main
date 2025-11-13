import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayInit,
} from '@nestjs/websockets';
import { Server, WebSocket } from 'ws';
import { createHandlerMap } from './handlerMap';
import { TransactionHandler } from './handler/transaction.handler';
import { CameraHandler } from './handler/camera.handler';
import { WeightHandler } from './handler/weight.handler';
import * as http from 'http';
import { QrCodeHandler } from './handler/qrcode.handler';
import { ConfigService } from '@nestjs/config';

@WebSocketGateway({ port: 9090 }) // HTTP server + WS server on port 9090
export class TransactionsWebSocket implements OnGatewayInit {
  @WebSocketServer()
  server: Server; // this will hold the WS server

  private handlerMap: ReturnType<typeof createHandlerMap>;

  constructor(
    private readonly transactionHandler: TransactionHandler,
    private readonly cameraHandler: CameraHandler,
    private readonly weightHandler: WeightHandler,
    private readonly  qrCodeHandler:QrCodeHandler,
    private readonly configService:ConfigService
    
  ) {
    this.handlerMap = createHandlerMap(
      this.transactionHandler,
      this.cameraHandler,
      this.weightHandler,
      this.qrCodeHandler
    );
  }

  afterInit() {
    console.log('🚀 WebSocket server initializing...');

    // Create the native WebSocket server
    const wss = new Server({ noServer: true });
    this.server = wss; // ✅ assign to this.server

    // Handle WS connections
    wss.on('connection', (ws: WebSocket) => {
      console.log('📥 Client connected to /transactions');

      ws.on('message', (msg: string) => this.handleTransaction(msg, ws));
      ws.on('close', () => console.log('❌ Client disconnected'));
    });

    // Create HTTP server to handle upgrade requests
    const httpServer = http.createServer();
    httpServer.on('upgrade', (request, socket, head) => {
      if (request.url === '/transactions') {
        wss.handleUpgrade(request, socket, head, (ws) => {
          wss.emit('connection', ws, request);
        });
      } else {
        socket.destroy(); // reject other paths
      }
    });

    httpServer.listen(this.configService.get('PORT_TRANSACTION_WS')??9090, () =>
      console.log(`🌐 WebSocket + HTTP server running on port ${this.configService.get('PORT_TRANSACTION_WS')??8080}`),
    );
  }

  async handleTransaction(message: string, client: WebSocket) {
    let payload: any;
    try {
      payload = JSON.parse(message);
    } catch {
      client.send(JSON.stringify({ status: 'error', message: 'Invalid JSON' }));
      return;
    }

    const { Type, data } = payload;
    const handler = this.handlerMap[Type];
//

    if (handler) {
      const result = handler(data);

      // Broadcast to all connected clients
      this.server.clients.forEach((c) => {
        if (c.readyState === WebSocket.OPEN) {
          c.send(JSON.stringify({ event: `${Type}Update`, data: result }));
        }
      });

      // Send result to sender as well
      client.send(JSON.stringify({ status: 'success', data: result }));
    } else {
      client.send(
        JSON.stringify({ status: 'error', message: `Unknown type: ${Type}` }),
      );
    }
  }
}
