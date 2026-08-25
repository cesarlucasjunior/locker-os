import { Module } from '@nestjs/common';
import { HardwareModule } from '../hardware/hardware.module';
import { PickupTokenService } from './pickup-token.service';
import { PickupAuthorizationService } from './pickup-authorization.service';
import { PickupHardwareListenerService } from './pickup-hardware-listener.service';
import { PickupController } from './pickup.controller';

@Module({
  imports: [HardwareModule],
  controllers: [PickupController],
  providers: [
    PickupTokenService,
    PickupAuthorizationService,
    PickupHardwareListenerService,
  ],
  exports: [PickupTokenService],
})
export class PickupModule {}
