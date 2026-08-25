import { Module } from '@nestjs/common';
import { HARDWARE_GATEWAY } from './hardware-gateway.interface';
import { VirtualLockerGateway } from './virtual-locker.gateway';
import { HardwareEventService } from './hardware-event.service';

@Module({
  providers: [
    HardwareEventService,
    VirtualLockerGateway,
    { provide: HARDWARE_GATEWAY, useExisting: VirtualLockerGateway },
  ],
  exports: [HARDWARE_GATEWAY, HardwareEventService],
})
export class HardwareModule {}
