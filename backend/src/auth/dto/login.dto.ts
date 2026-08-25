import { IsEmail, IsOptional, IsString, MinLength } from 'class-validator';

export class LoginDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(8)
  password!: string;

  /** Omitido apenas para login de SUPER_ADMIN (sem tenant). */
  @IsOptional()
  @IsString()
  tenantSlug?: string;
}
