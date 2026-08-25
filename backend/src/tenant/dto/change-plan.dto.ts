import { PlanCode } from '@prisma/client';
import { IsEnum } from 'class-validator';

export class ChangePlanDto {
  @IsEnum(PlanCode)
  planCode!: PlanCode;
}
