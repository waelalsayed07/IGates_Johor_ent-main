import { NestFactory } from '@nestjs/core';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { WeighbridgeService } from './hardware/weighbridge.service';

@Module({
  imports: [ConfigModule.forRoot()],
  providers: [WeighbridgeService],
})
class WeighbridgeTestModule {}

async function main() {
  const app = await NestFactory.createApplicationContext(WeighbridgeTestModule);
  const service = app.get(WeighbridgeService);

  try {
    const weight = await service.readWeight();
    console.log(`✅ Truck weight: ${weight}`);
  } catch (error) {
    console.error(`❌ Error reading weight: ${error.message}`);
  } finally {
    await app.close();
  }
}

main();