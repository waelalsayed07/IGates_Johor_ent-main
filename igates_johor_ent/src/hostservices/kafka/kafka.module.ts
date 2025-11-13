import { Module } from '@nestjs/common';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { KafkaService } from './kafka.service';
import { KafkaConsumer } from './kafka.consumer';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { PermitsModule } from 'src/sections/permits/permits.module';
import { MessageHandlerService } from './messagehandler.service';
import { DecisionUiGateway } from 'src/websockets/decision-ui.gateway';
import { RedisOmModule } from '../redis/redis-om.module';
import { HardwareManagerModule } from 'src/hardware/manager/hardwareManager.module';
import { RedisService } from '../redis/redis.service';
import { PermitsService } from 'src/sections/permits/permits.service';
import { StorageService } from 'src/storage.service';
import { RecoveryModule } from 'src/sections/recoveryTransactions/recovery.module';
import { TransactionsModule } from 'src/sections/transactions/transactions.module';
import { getKafkaTopics } from './kafka-topics';

@Module({
  imports: [
    HardwareManagerModule,
    RedisOmModule,
    PermitsModule,
    RecoveryModule,
    ConfigModule.forRoot(),
    TransactionsModule,
    ClientsModule.registerAsync([
      {
        name: 'KAFKA_SERVICE',
        imports: [ConfigModule],
        inject: [ConfigService],
        useFactory: (configService: ConfigService) => {
          const brokers = (configService.get<string>('KAFKA_BOOTSTRAP_SERVERS') || '')
            .split(',')
            .map((b) => b.trim())
            .filter(Boolean);

          return {
            transport: Transport.KAFKA,
            options: {
              client: {
                clientId: configService.get<string>('KAFKA_CONSUMER_GROUP') || 'JOH-igates-ent-consumer',
                brokers,
                connectionTimeout: 30000,
                requestTimeout: 60000,
              },
              consumer: {
                groupId: configService.get<string>('KAFKA_CONSUMER_GROUP') || 'JOH-igates-ent-consumer',
                sessionTimeout: 45000,
                heartbeatInterval: 3000,
                allowAutoTopicCreation: true,
                // 👇 this is the right place for fromBeginning
                subscribe: { fromBeginning: false },
              },
              run: {
                autoCommit: true,
                eachBatchAutoResolve: true,
              },
            },
          };
        },
      },
    ]),
  ],
  providers: [
    KafkaService,
    MessageHandlerService,
    DecisionUiGateway,
    RedisService,
    PermitsService,
    StorageService,
    {
      provide: 'KAFKA_TOPICS',
      inject: [ConfigService],
      useFactory: (config: ConfigService) => getKafkaTopics(config),
    },
  ],
  controllers: [KafkaConsumer],
  exports: [KafkaService, MessageHandlerService, 'KAFKA_TOPICS'],
})
export class KafkaModule {}
