import { Module } from '@nestjs/common';
import { CondominiumModule } from '../condominium/condominium.module';
import { HardwareModule } from '../hardware/hardware.module';
import { LockerService } from './locker.service';
import { LockerController } from './locker.controller';

@Module({
  imports: [CondominiumModule, HardwareModule],
  controllers: [LockerController],
  providers: [LockerService],
  exports: [LockerService],
})
export class LockerModule {}
