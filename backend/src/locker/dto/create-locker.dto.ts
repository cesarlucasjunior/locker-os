import { IsOptional, IsString, IsUUID, MinLength } from 'class-validator';

export class CreateLockerDto {
  @IsUUID()
  condominiumId!: string;

  @IsString()
  @MinLength(1)
  name!: string;

  @IsOptional()
  @IsString()
  manufacturer?: string;

  @IsOptional()
  @IsString()
  serialNumber?: string;
}
