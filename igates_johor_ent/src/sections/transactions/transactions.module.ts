import { StorageService } from 'src/storage.service';
import { TransactionsController } from './transactions.controller';
import { TransactionsService } from './transactions.service';
/*
https://docs.nestjs.com/modules
*/

import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';

@Module({
    imports: [HttpModule],
    controllers: [TransactionsController],
    providers: [
        TransactionsService,StorageService],
    exports:[TransactionsService]
})
export class TransactionsModule { }
