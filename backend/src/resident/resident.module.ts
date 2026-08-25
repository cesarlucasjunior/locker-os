import { Module } from '@nestjs/common';
import { CondominiumModule } from '../condominium/condominium.module';
import { ResidentService } from './resident.service';
import { ResidentController } from './resident.controller';

@Module({
  imports: [CondominiumModule],
  controllers: [ResidentController],
  providers: [ResidentService],
})
export class ResidentModule {}
