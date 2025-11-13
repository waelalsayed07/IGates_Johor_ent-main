import { Controller, Logger } from '@nestjs/common';
import {
  Payload,
  Ctx,
  KafkaContext,
  MessagePattern,
} from '@nestjs/microservices';
import { PermitsService } from 'src/sections/permits/permits.service';
import { MessageHandlerService } from './messagehandler.service';
import { DynamicIndexManager } from '../redis/dynamic-index.manager';
import { ConfigService } from '@nestjs/config';

@Controller()
export class KafkaConsumer {
  private readonly logger = new Logger(KafkaConsumer.name);

  // 🟢 Store topics as properties
  private readonly johTopic: string;
  private readonly permitsTopic: string;

  constructor(
    private readonly permitsService: PermitsService,
    private readonly messagHandler: MessageHandlerService,
    private readonly redisService: DynamicIndexManager,
    private readonly configService: ConfigService,
  ) {
    this.johTopic = this.configService.get('KAFKA_TOPIC_JOH_ENT') || 'JOH-ENT1';
    this.permitsTopic =
      this.configService.get('KAFKA_TOPIC_PERMITS') || 'PERMITS';
  }

  // ✅ Use a default string to satisfy TS; the real topic comes from runtime property
  @MessagePattern('JOH-ENT1')
  async handleJoh(@Payload() message: any, @Ctx() context: KafkaContext) {
    const topic = context.getTopic();
    console.log(`Topic : ${topic} , message : ${message}`);

    if (topic !== this.johTopic) return; // skip if not matching env topic
    this.logger.log(`Consumed JOH: ${JSON.stringify(message)}`);
    this.messagHandler.handler(message);
  }
  @MessagePattern('JOH-ENT2')
  async handleJent2oh(@Payload() message: any, @Ctx() context: KafkaContext) {
    const topic = context.getTopic();
    console.log(`Topic : ${topic} , message : ${message}`);

    if (topic !== this.johTopic) return; // skip if not matching env topic
    this.logger.log(`Consumed JOH: ${JSON.stringify(message)}`);
    this.messagHandler.handler(message);
  }
  @MessagePattern('PERMITS')
  async handlePermits(@Payload() message: any, @Ctx() context: KafkaContext) {
    const topic = context.getTopic();
    if (topic !== this.permitsTopic) return; // skip if not matching env topic
    this.logger.log(`Consumed PERMITS: ${JSON.stringify(message)}`);
    await this.permitsService.createOrUpdatePermits(message);
    await this.redisService.reloadIndexWithData();
  }
}
