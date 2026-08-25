import { IsString, MinLength } from 'class-validator';

export class UpdateUnitDto {
  @IsString()
  @MinLength(1)
  identifier!: string;
}
