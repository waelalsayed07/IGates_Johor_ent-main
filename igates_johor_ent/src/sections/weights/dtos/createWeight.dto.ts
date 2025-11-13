import { IsOptional, IsString, IsNumber, IsDateString } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateWeightDto {
  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  AXLE_1_WEIGHT?: number;

  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  AXLE_2_WEIGHT?: number;

  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  AXLE_3_WEIGHT?: number;

  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  AXLE_4_WEIGHT?: number;

  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  AXLE_5_WEIGHT?: number;

  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  AXLE_6_WEIGHT?: number;

  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  AXLE_7_WEIGHT?: number;

  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  AXLE_8_WEIGHT?: number;

  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  AXLE_9_WEIGHT?: number;

  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  AXLE1_AXLE2_DIST?: number;

  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  AXLE2_AXLE3_DIST?: number;

  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  AXLE3_AXLE4_DIST?: number;

  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  AXLE4_AXLE5_DIST?: number;

  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  AXLE5_AXLE6_DIST?: number;

  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  AXLE6_AXLE7_DIST?: number;

  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  AXLE7_AXLE8_DIST?: number;

  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  AXLE8_AXLE9_DIST?: number;

  @IsOptional()
  @IsString()
  TIME?: string;

  @IsOptional()
  @IsString()
  DATE?: string;

  @IsOptional()
  @IsString()
  ORIGIN?: string;

  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  TOTAL_WEIGHT?: number;

  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  SPEED?: number;

  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  NUMBER_OF_AXLES?: number;
}
