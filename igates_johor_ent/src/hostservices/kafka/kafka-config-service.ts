import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class KafkaConfigService {
  constructor(private readonly configService: ConfigService) {}

  getBrokers(): string[] {
    const brokers = this.configService.get<string>('KAFKA_BOOTSTRAP_SERVERS');
    if (!brokers) throw new Error('KAFKA_BOOTSTRAP_SERVERS is not defined in env file');
    return brokers.split(',').map(b => b.trim());
  }
}
