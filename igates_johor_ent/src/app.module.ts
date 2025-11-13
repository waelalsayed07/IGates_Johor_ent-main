import { RecoveryModule } from './sections/recoveryTransactions/recovery.module';
import { RedisOmModule } from './hostservices/redis/redis-om.module';
import { LedScreenModule } from './hardware/LEDScreen/ledscreen.module';
import { QrCodeHandler } from './websockets/handler/qrcode.handler';
import { MessageHandlerService } from './hostservices/kafka/messagehandler.service';
import { WeightsModule } from './sections/weights/weights.module';
import { WeightsController } from './sections/weights/weights.controller';
import { TransactionsModule } from './sections/transactions/transactions.module';
import { TransactionsController } from './sections/transactions/transactions.controller';
import { PermitsModule } from './sections/permits/permits.module';
import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { KafkaModule } from './hostservices/kafka/kafka.module';
import { ConfigModule } from '@nestjs/config';
import { TransactionsWebSocket } from './websockets/transactions.gateway';
import { GatesClientWebSocket } from './websockets/gates-client.gateway';
import { ServeStaticModule } from '@nestjs/serve-static';
import { join } from 'path';
import { DecisionUiGateway } from './websockets/decision-ui.gateway';
import { TransactionHandler } from './websockets/handler/transaction.handler';
import { CameraHandler } from './websockets/handler/camera.handler';
import { HttpModule } from '@nestjs/axios';
import { ConfigController } from './config.controller';

import { WeightHandler } from './websockets/handler/weight.handler';
import { StorageService } from './storage.service';
import { HardwareManagerModule } from './hardware/manager/hardwareManager.module';
import { HardwareManager } from './hardware/manager/hardwareManager.service';
import { StorageModule } from './storage.module';
import { PLCModule } from './hardware/plcHardware/plc.module';

@Module({
  imports: [
    RecoveryModule,
    RedisOmModule,
    LedScreenModule,
    HardwareManagerModule, // ✅ imports module that provides TransactionHandler
    WeightsModule,
    TransactionsModule,
    PermitsModule,
    HttpModule,
    StorageModule, // ✅ import here once
    PLCModule,
    ConfigModule.forRoot({
      envFilePath: `.env.${process.env.NODE_ENV || 'development'}`,
      isGlobal: true,
    }),
    ServeStaticModule.forRoot({
      rootPath: join(__dirname, '..', 'src/public'),
    }),
    KafkaModule,
  ],
  controllers: [
    WeightsController,
    TransactionsController,
    AppController,
    ConfigController,
  ],
  providers: [
    QrCodeHandler,
    MessageHandlerService,
    AppService,
    TransactionsWebSocket,
    GatesClientWebSocket,
    TransactionHandler,
    CameraHandler,
    WeightHandler,
    DecisionUiGateway,
  ],
  exports: [TransactionHandler, CameraHandler, WeightHandler],
})
export class AppModule {}
