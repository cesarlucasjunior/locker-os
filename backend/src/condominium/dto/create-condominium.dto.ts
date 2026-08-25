import { IsOptional, IsString, MinLength } from 'class-validator';

export class CreateCondominiumDto {
  @IsString()
  @MinLength(2)
  name!: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsString()
  timezone?: string;
}
