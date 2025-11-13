import { Controller, Get } from '@nestjs/common';
import { WeighbridgeService } from './hardware/weighbridge.service';

@Controller('weighbridge')
export class WeighbridgeController {
  constructor(private readonly weighbridgeService: WeighbridgeService) {}

  @Get('test')
  async testWeighbridge(): Promise<{ weight: number }> {
    try {
      console.log('TEST started');
      const weight = await this.weighbridgeService.readWeight();
      console.log(`🧪 Test weight received: ${weight}`);
      return { weight };
    } catch (error) {
      console.error('❌ Test failed:', error.message);
      return { weight: -1 }; // Use -1 or null to indicate failure
    }
  }
}



/*console.log('🚀 Starting weighbridge test...');

import { WeighbridgeService } from './hardware/weighbridge.service';

async function main() {
   const service = new WeighbridgeService();
   try {
    const weight = await service.readWeight();
     console.log(`✅ Truck weight: ${weight}`);
   } catch (error) {
     console.error(`❌ Error reading weight: ${error.message}`);
   }
}

main();*/