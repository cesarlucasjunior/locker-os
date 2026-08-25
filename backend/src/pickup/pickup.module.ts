import { Module } from '@nestjs/common';
import { PickupTokenService } from './pickup-token.service';

@Module({
  providers: [PickupTokenService],
  exports: [PickupTokenService],
})
export class PickupModule {}
