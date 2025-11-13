import { Body, Controller, Post, HttpCode, HttpStatus, Req, Get } from '@nestjs/common';
import { UploadTransactionDTO } from './dtos/uploadTransactionDTO';
import { UploadTransactionImageDTO } from './dtos/uploadTransactionImageDTO';
import type { Request } from 'express';
import { StorageService } from 'src/storage.service';

@Controller('transactions')
export class TransactionsController {
  constructor(private readonly storageService:StorageService){

  }
  @Post('uploadTransaction')
  @HttpCode(HttpStatus.OK) // 👈 force 200 OK
  async uploadTransaction(@Body() dto: UploadTransactionDTO) {
    console.log('📥 Received transaction:', dto);
    return {
      message: 'Transaction uploaded successfully',
      data: dto,
    };
  }
 @Post('uploadTransactionImage')
  @HttpCode(HttpStatus.OK) // force 200 OK
  async uploadTransactionImage(
    @Body() dto: UploadTransactionImageDTO,
    @Req() req: Request,
  ) {
    // Content-Length header (bytes)
    const contentLength = req.headers['content-length'];

    console.log('📥 Received transaction image DTO:', dto);
    console.log('📏 Request size (bytes):', contentLength);

    return {
      message: 'Transaction image uploaded successfully',
      size: `${contentLength} Bytes`,
      data: dto,
    };
  }
  @Get('checkHasTransaction')
  @HttpCode(HttpStatus.OK)
  async checkHasTransaction() {
    const transaction = this.storageService.getItem('TRANSACTION') ?? '';

    return {
      hasTransaction: transaction,
    };
  }

}

