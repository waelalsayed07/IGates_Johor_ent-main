import { Body, Controller, Get, Post } from '@nestjs/common';
import { AppService } from './app.service';
import { KafkaService } from './hostservices/kafka/kafka.service';
import { IsString } from 'class-validator';

class LoginDto {
  
    @IsString()
  username: string;
  
    @IsString()
  password: string;
  
    @IsString()
  country: string;
}
@Controller("app")
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  getHello(): string {
    return this.appService.getHello();
  }
 @Post('test')
  async test(@Body() body: LoginDto) {
    console.log(body)
    // await this.hostService.publishLoginEvent(body.username,body.country);
    return { status: 'ok', message: 'Login event published' };
  }

}
