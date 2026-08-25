import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Public } from '../auth/decorators/public.decorator';
import { PickupAuthorizationService } from './pickup-authorization.service';

@Controller('pickup')
export class PickupController {
  constructor(
    private readonly pickupAuthorizationService: PickupAuthorizationService,
  ) {}

  @Public()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Get(':token')
  preview(@Param('token') token: string) {
    return this.pickupAuthorizationService.preview(token);
  }

  @Public()
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @Post(':token/authorize')
  authorize(@Param('token') token: string) {
    return this.pickupAuthorizationService.authorize(token);
  }
}
