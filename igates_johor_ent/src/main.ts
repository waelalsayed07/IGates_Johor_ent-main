import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { ConfigService } from '@nestjs/config';
import { ValidationPipe } from '@nestjs/common';
import * as bodyParser from 'body-parser';
import { IoAdapter } from '@nestjs/platform-socket.io';

async function bootstrap() {
  // Create the main application
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);

  // 🔧 Read Kafka settings from .env
  const brokers = (configService.get<string>('KAFKA_BOOTSTRAP_SERVERS') || '')
    .split(',')
    .map((b) => b.trim())
    .filter(Boolean);

  const groupId =
    configService.get<string>('KAFKA_CONSUMER_GROUP') || 'igates-consumer-ent';

  const kafkaTopics = app.get('KAFKA_TOPICS'); // from KafkaModule provider
  const fromBeginning = true ;

  console.log('📌 Kafka Configuration:');
  console.log(' - Brokers:', brokers);
  console.log(' - Group ID:', groupId);
  console.log(' - Read from beginning:', fromBeginning);
  console.log(' - Topics:', kafkaTopics);

  // 🔥 Connect Kafka microservice
  app.connectMicroservice<MicroserviceOptions>({
    transport: Transport.KAFKA,
    options: {
      client: {
        clientId: 'igates-ent',
        brokers,
        retry: {
          retries: 8,
          initialRetryTime: 300,
        },
      },
      consumer: {
        groupId,
        // ✅ allow reading old messages when KAFKA_FROM_BEGINNING=true
        allowAutoTopicCreation: true,
        sessionTimeout: 45000,
        heartbeatInterval: 3000,
        subscribe: { fromBeginning },
      },
      run: {
        autoCommit: true,
        eachBatchAutoResolve: true,
      },
    },
  });

  // ✅ Validation pipe (for all DTOs)
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // remove unknown props
      forbidNonWhitelisted: true, // throw error for unknown props
      transform: true, // auto transform payloads to DTOs
    }),
  );

  // ✅ Allow larger JSON request bodies
  app.use(bodyParser.json({ limit: '30mb' }));
  app.use(bodyParser.urlencoded({ limit: '30mb', extended: true }));

  // ✅ Enable CORS for REST APIs
  app.enableCors({
    origin: '*', // you can restrict this later
  });

  // ✅ Enable CORS for WebSocket connections
  app.useWebSocketAdapter(new IoAdapter(app));

  // 🚀 Start all microservices
  await app.startAllMicroservices();

  // 🚀 Start HTTP server
  const port = configService.get('PORT_APP') ?? 9091;
  await app.listen(port, '0.0.0.0');

  console.log(`🚀 HTTP server running at http://0.0.0.0:${port}`);
}

bootstrap();
