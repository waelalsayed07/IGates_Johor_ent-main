// src/plc/plc.service.ts
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import ModbusRTU from 'modbus-serial';

@Injectable()  // <-- important
export class PLC {
  private client: ModbusRTU;
  public connected = false;

  constructor(private configService: ConfigService) {
    this.client = new ModbusRTU();
  }

  async connect(): Promise<void> {
    try {
      const host = this.configService.get<string>('PLC_HOST');
      const port = this.configService.get<number>('PLC_PORT');

      if (!host || !port) {
        throw new Error(`PLC config missing (PLC_HOST=${host}, PLC_PORT=${port})`);
      }

      await this.client.connectTCP(host, { port });
      this.connected = true;
      console.log(`✅ PLC connected at ${host}:${port}`);
    } catch (err: any) {
      this.connected = false;
      console.error('❌ PLC connection error:', err.message);
      setTimeout(() => this.connect(), 5000);
    }
  }

  async disconnect(): Promise<void> {
    try {
      if (this.client) {
        this.client.close(() => {
          console.log('🔌 PLC connection closed');
        });
        this.connected = false;
      }
    } catch (err: any) {
      console.error('⚠️ Error during PLC disconnect:', err.message);
    }
  }

  async writeCoil(address: number, state: boolean): Promise<void> {
    if (!this.connected) {
      console.warn('⚠️ Not connected to PLC');
      return;
    }
    try {
      await this.client.writeCoil(address, state);
      console.log(`Coil ${address} set to ${state}`);
    } catch (err: any) {
      console.error(`Error writing coil ${address}:`, err.message);
    }
  }

  async readCoil(address: number, length: number): Promise<boolean> {
    if (!this.connected) {
      console.warn('⚠️ Not connected to PLC');
      return false;
    }
    try {
      const result = await this.client.readCoils(address, length);
      return result.data[0];
    } catch (err: any) {
      console.error(`Error reading coil ${address}:`, err.message);
      return false;
    }
  }

  async readDiscreteInput(address: number): Promise<number | null> {
    if (!this.connected) return null;
    try {
      const resp = await this.client.readDiscreteInputs(address, 1);
      return resp.data[0] ? 1 : 0;
    } catch (err: any) {
      console.error(`Error reading input ${address}:`, err.message);
      return null;
    }
  }
}
