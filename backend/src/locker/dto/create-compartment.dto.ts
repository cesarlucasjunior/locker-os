import { IsEnum, IsString, MinLength } from 'class-validator';
import { CompartmentSize } from '@prisma/client';

export class CreateCompartmentDto {
  @IsString()
  @MinLength(1)
  code!: string;

  @IsEnum(CompartmentSize)
  size!: CompartmentSize;
}
