// src/hostservice/host.service.ts
import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import { ClientKafka } from '@nestjs/microservices';

@Injectable()
export class KafkaService implements OnModuleInit {
  constructor(
    @Inject('KAFKA_SERVICE') private readonly kafka: ClientKafka,
  ) {}

  async onModuleInit() {
    await this.kafka.connect();
  }

  async publishLoginEvent(username: string,country:string) {
    const payload =  {
      type:'PERMITED',
      data:{
        truckNumber:12345
      }
    };
  }
}
