// handlerMap.factory.ts
import { CameraHandler } from "./handler/camera.handler";
import { QrCodeHandler } from "./handler/qrcode.handler";
import { TransactionHandler } from "./handler/transaction.handler";
import { WeightHandler } from "./handler/weight.handler";

export const createHandlerMap = (
  transactionHandler: TransactionHandler,
  cameraHandler: CameraHandler,
  wieghtHandler: WeightHandler,
  qrCodeHandler:QrCodeHandler
) => ({
  Transaction: (data: any) => transactionHandler.process(data),
  Camera: (data: any) => cameraHandler.process(data),
  Weight:(data:any)=> wieghtHandler.process(data),
  QrCode:(data:any)=> qrCodeHandler.process(data)
});
