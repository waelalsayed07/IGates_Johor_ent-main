// src/transactions/dtos/uploadTransactionImageDTO.ts
import { IsInt, IsNotEmpty, IsOptional, IsString, IsBoolean } from 'class-validator';

export class UploadTransactionImageDTO {
  @IsInt()
  VEHICLE_ID: number;

  @IsString()
  VehicleThumbnail: string;   // base64 or URL

  @IsString()
  @IsNotEmpty()
  gate_name: string;

  @IsOptional()
  @IsBoolean()
  isReupload?: boolean;
}
