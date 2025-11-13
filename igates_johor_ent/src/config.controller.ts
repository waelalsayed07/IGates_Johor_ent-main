import { Controller, Get } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Controller('config')
export class ConfigController {
  constructor(private config: ConfigService) {}

  @Get()
  getConfig() {
    return {
      wsUrl: this.config.get<string>('WS_URL'),
    };
  }
}
