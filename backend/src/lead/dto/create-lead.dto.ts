import {
  IsEmail,
  IsInt,
  IsOptional,
  IsPhoneNumber,
  IsString,
  Min,
  MinLength,
} from 'class-validator';

export class CreateLeadDto {
  @IsString()
  @MinLength(2)
  name!: string;

  @IsString()
  @MinLength(2)
  company!: string;

  @IsEmail()
  email!: string;

  @IsPhoneNumber()
  whatsapp!: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  lockerCount?: number;

  @IsString()
  @MinLength(2)
  operationType!: string;

  @IsOptional()
  @IsString()
  message?: string;
}
