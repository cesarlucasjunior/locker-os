import { Module } from '@nestjs/common';
import { CondominiumModule } from '../condominium/condominium.module';
import { LockerService } from './locker.service';
import { LockerController } from './locker.controller';

@Module({
  imports: [CondominiumModule],
  controllers: [LockerController],
  providers: [LockerService],
  exports: [LockerService],
})
export class LockerModule {}
