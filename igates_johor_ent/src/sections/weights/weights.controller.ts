import { Body, Controller, Post } from '@nestjs/common';
import { CreateWeightDto } from './dtos/createWeight.dto';
import { WeightsService } from './weights.service';

@Controller('weights')
export class WeightsController {

    constructor(private readonly weightsService:WeightsService){
        
    }
    @Post('createWeight')
    async create(@Body() createWeightDto: CreateWeightDto) {
        console.log('Received:', createWeightDto);
        // await this.weightsService.sendToWebSocket(createWeightDto);
        return {
            message: 'Weight data received successfully',
            data: createWeightDto,
        };
    }
}
