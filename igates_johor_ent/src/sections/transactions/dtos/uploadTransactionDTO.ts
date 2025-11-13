import { IsInt, IsString, IsDateString, IsOptional, IsBoolean } from 'class-validator';

export class UploadTransactionDTO {
  @IsInt()
  VEHICLE_ID: number;

  @IsString()
  VEHICLE_TYPE: string;

  @IsDateString()
  VEHICLE_TS: string;

  @IsString()
  lp_digits: string;

  @IsOptional()
  @IsString()
  lp_arabic_letter?: string;

  @IsOptional()
  @IsString()
  lp_english_letter?: string;

  @IsString()
  lp_country: string;

  @IsString()
  gate_name: string;

  @IsOptional()
  @IsBoolean()
  isReupload?: boolean;
}
