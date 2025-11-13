// kafka-topics.config.ts
import { ConfigService } from '@nestjs/config';

export const getKafkaTopics = (configService: ConfigService) => ({
  PERMITS: configService.get<string>('KAFKA_TOPIC_PERMITS', 'PERMITS'),
  JOH_ENT: configService.get<string>('KAFKA_TOPIC_JOH_ENT', 'JOH-ENT1'),
});
