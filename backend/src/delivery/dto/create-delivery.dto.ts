import { IsEnum, IsOptional, IsString, IsUUID } from 'class-validator';
import { CompartmentSize } from '@prisma/client';

export class CreateDeliveryDto {
  @IsUUID()
  residentId!: string;

  @IsEnum(CompartmentSize)
  size!: CompartmentSize;

  @IsOptional()
  @IsString()
  description?: string;
}
