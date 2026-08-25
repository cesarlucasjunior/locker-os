import {
  IsBoolean,
  IsOptional,
  IsPhoneNumber,
  IsString,
  IsUUID,
  MinLength,
} from 'class-validator';

export class CreateResidentDto {
  @IsUUID()
  unitId!: string;

  @IsString()
  @MinLength(2)
  name!: string;

  @IsPhoneNumber()
  phone!: string;

  @IsOptional()
  @IsBoolean()
  whatsappOptIn?: boolean;
}
