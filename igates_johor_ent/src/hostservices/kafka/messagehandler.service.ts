import { Injectable } from '@nestjs/common';
import { DecisionUiGateway } from 'src/websockets/decision-ui.gateway';
import { HardwareManager } from 'src/hardware/manager/hardwareManager.service';
import { PermitsService } from 'src/sections/permits/permits.service';
import { StorageService } from 'src/storage.service';
import { RedisService } from '../redis/redis.service';
import { DynamicIndexManager } from '../redis/dynamic-index.manager';
import { RecoveryService } from 'src/sections/recoveryTransactions/recovery.service';
import { TransactionsService } from 'src/sections/transactions/transactions.service';
@Injectable()
export class MessageHandlerService {
  private actionMap: Record<string, (...args: any[]) => Promise<void>> = {
    PERMITTED: () => this.handlePermited(),
    NOT_PERMITTED: () => this.handleNotPermited(),
    OPEN_FRONT_BARRIER: () => this.handleOpenFrontBarrier(),
    CLOSE_FRONT_BARRIER: () => this.handleCloseFrontBarrier(),
    OPEN_REAR_BARRIER: () => this.handleOpenRearBarrier(),
    CLOSE_REAR_BARRIER: () => this.handleCloseRearBarrier(),
    REST_KIOSK_COMMAND: () => this.handleResetLane(true),
    UpdatedTruckInfo: (data) => this.handleUpdatedTruckInfo(data),
    CHANGE_MODE: (data) => this.handleChangeMode(data),
    MANUAL_TRANSACTION: (data?, gateCode?) =>
      this.handleManualTransaction(data, gateCode),
    MANUAL_QRCODE: (data?) => this.handleManualQrCode(data),
    MANUAL_WEIGHT: () => this.handleManualWeight(),
    RECACHING_PERMITS: () => this.handleReCaching()
  };

  constructor(
    private decisionUiGateway: DecisionUiGateway,
    private hardwareManager: HardwareManager,
    private permitService: PermitsService,
    private readonly storage: StorageService,
    private readonly redisService: DynamicIndexManager,
    private readonly recoveryService: RecoveryService,
    private readonly transactionService: TransactionsService,
  ) { }

  async handler(data: any) {
    console.log('📥 Incoming data:', data);

    let entity = (data?.EntityData ?? '').toString().replace(/"/g, '').trim();
    console.log('🔎 Normalized EntityData:', entity);

    let action = this.actionMap[entity];
    if (action) {
      await action();
      return;
    }

    try {
      const commandCode = JSON.parse(data?.EntityData ?? '{}');

      entity = (commandCode?.Command ?? commandCode?.Type ?? '')
        .toString()
        .replace(/"/g, '')
        .trim();

      const actionTryCall = this.actionMap[entity];
      if (actionTryCall) {
        await actionTryCall(commandCode?.data, commandCode?.GateCode);
      } else {
        console.warn(`⚠️ Unknown type: ${entity}`);
      }
    } catch (err) {
      console.error('❌ Failed to parse EntityData JSON:', err);
    }
  }
  // ✅ Dedicated function to emit decision data
  private sendTransactionToWebUi(payload: {
    type: string;
    data: { plateNumber: string; plateCode: string };
  }) {
    if (!this.decisionUiGateway?.server) {
      console.warn('⚠️ DecisionUiGateway not initialized yet');
      return;
    }
    this.decisionUiGateway.server.emit('decision-response', payload);
    console.log('📡 Sent decision to WebSocket:', payload);
  }
  // ✅ Utility
  private sendDecisionToWebUi(payload: {
    type: string;
    data: { decision: string };
  }) {
    if (!this.decisionUiGateway?.server) {
      console.warn('⚠️ DecisionUiGateway not initialized yet');
      return;
    }
    this.decisionUiGateway.server.emit('decision-response', payload);
    console.log('📡 Sent decision to WebSocket:', payload);
  }
  public async resetUI() {
    this.storage.removeItem('WEIGHT');
    this.storage.removeItem('TRANSACTION');
    this.storage.removeItem('PERMIT');
    this.sendDecisionToWebUi({
      type: 'reset',
      data: {
        decision: '',
      },
    });
  }
  // ✅ Handlers
  private async handlePermited() {
    console.log('✅ Permitted action executed');
    await this.sleep(2000);
    this.sendDecisionToWebUi({
      type: 'DECISION',
      data: { decision: 'PERMITTED' },
    });
    await this.hardwareManager.writeCoil('GATE_ACCEPT_OR_REJECT', true, true);
    try {
      await this.transactionService.callResetAPI()

      
    } catch (error) {
            console.log('reset error',error)

    }
    await this.sleep(7000);
    try {
      await this.handleResetLane();


    } catch (error) {
      console.log('reset error',error)
    }
  }

  private async handleNotPermited() {
    console.log('❌ Not Permitted action executed');
    this.sendDecisionToWebUi({
      type: 'DECISION',
      data: { decision: 'NOT_PERMITTED' },
    });
    await this.hardwareManager.writeCoil('GATE_ACCEPT_OR_REJECT', true, true);
    await this.sleep(7000);
    await this.handleResetLane();
    // await this.transactionService.callResetAPI()

  }

  private async handleOpenFrontBarrier() {
    console.log('🚧 Opening front barrier...');
    if (!this.hardwareManager.plcIsConnect()) {
      await this.hardwareManager.startAutoRead();
    }
    await this.hardwareManager.writeCoil('OPEN_FRONT_BARRIER', true, true);
    await this.hardwareManager.stopAutoRead(); // 👈 safer than unknown disconnect
  }

  private async handleCloseFrontBarrier() {
    console.log('🚧 Closing front barrier...');
    await this.hardwareManager.writeCoil('CLOSE_FRONT_BARRIER', true, true);
  }

  private async handleOpenRearBarrier() {
    console.log('🚧 Opening rear barrier...');
    if (!this.hardwareManager.plcIsConnect()) {
      await this.hardwareManager.startAutoRead();
    }
    await this.hardwareManager.writeCoil('OPEN_REAR_BARRIER', true, true);
    await this.hardwareManager.stopAutoRead();
  }

  private async handleCloseRearBarrier() {
    console.log('🚧 Closing rear barrier...');
    await this.hardwareManager.writeCoil('CLOSE_REAR_BARRIER', true, true);
  }

  private async handleResetLane(isResetCo: boolean = false) {
    console.log('🚧 Reset lane ...');
    if (!this.hardwareManager.plcIsConnect()) {
      await this.hardwareManager.startAutoRead();
    }
    await this.hardwareManager.resetLaneHandler(1, isResetCo);
    await this.sleep(7000);
    await this.resetUI();
  }

  private async handleUpdatedTruckInfo(permit) {
    console.log('🚛 Updating truck info for permit:', permit?.PermitNumber);
    const permitInfo = await this.permitService.getPermitInfo(permit?.PermitNumber);
    console.log('Permit data:', permitInfo);
    await this.storage.setItem('PERMIT', JSON.stringify(permitInfo));
    this.sendTransactionToWebUi({
      type: 'Transaction',
      data: {
        plateNumber: permitInfo?.TruckPlateNumber?.toString() ?? '',
        plateCode: permitInfo?.TruckPlateCode?.toString() ?? '',
      },
    });
  }

  private async handleChangeMode(data: any) {
    console.log('Change Mode Handle', data);
    let config = {
      kioskMode: data == 'OFFLINE' ? 'OFFLINE' : 'ONLINE',
    };
    await this.redisService.upsert('SYSTEM_CONFIG', 'KIOSK_MODE', config);
    if (config.kioskMode == 'ONLINE') {
      await this.recoveryService.recoveryHandler();
    }
  }

  private async handleManualTransaction(data, gateCode) {
    console.log('handle Manual Transaction: ', data, ' GateCode: ', gateCode);

    await this.transactionService.manualTransaction(data, gateCode);
  }

  private async handleManualQrCode(data) {
    console.log('handle QrCode: ', data);

    await this.transactionService.manualQrCode(data);
  }

  public async handleManualWeight() {
    await this.hardwareManager.weighingProcessHandler(1);
  }
  private async handleReCaching() {
    console.log('handle Recaching start!!');
    this.redisService.flushByPrefix('PERMITS')
    // this.permitService.reCaching();
  }
  
  private sleep(ms: number) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
