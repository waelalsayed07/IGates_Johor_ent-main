/* Johor Port WB Service Code */
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as net from 'net';

@Injectable()
export class WeighbridgeService {
  constructor(private readonly configService: ConfigService) {}

  async readWeight(): Promise<number> {
    return new Promise((resolve, reject) => {
      const client = new net.Socket();
      const IP = this.configService.get<string>('WEIGHT_URL') ?? '127.0.0.1';
      const PORT = this.configService.get<number>('WEIGHT_PORT') ?? 23;

      let buffer = '';
      let resolved = false;

      client.connect(PORT, IP, () => {
        console.log(`✅ Connected to weighbridge at ${IP}:${PORT}`);
        // ⚠️ If device requires a command, uncomment this:
        // client.write('READ\r\n');
      });

      client.on('data', (data: Buffer) => {
        if (resolved) return;

        buffer += data.toString('ascii');
        const lines = buffer.split(/[\r\n]+/);
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          if (line.trim()) {
            console.log('📦 Raw line:', line);

            const parts = line.split(',');
            const weightPart = parts[2]?.trim(); // e.g. "+0000080kg"

            const match = weightPart?.match(/([+-]?\d+)/);
            if (match) {
              const weight = parseInt(match[1], 10);
              console.log(`✅ Parsed weight: ${weight}`);
              resolved = true;
              client.destroy();
              return resolve(weight);
            }
          }
        }
      });

      client.on('error', (err) => {
        if (!resolved) {
          console.error(`❌ TCP error: ${err.message}`);
          reject(err);
        }
      });

      client.on('close', () => {
        console.log('🔒 Connection closed');
      });
    });
  }
}
