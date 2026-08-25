import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { DeliveryStatus } from '@prisma/client';
import { Roles } from '../auth/decorators/roles.decorator';
import { DeliveryService } from './delivery.service';
import { CreateDeliveryDto } from './dto/create-delivery.dto';

@Controller('deliveries')
export class DeliveryController {
  constructor(private readonly deliveryService: DeliveryService) {}

  @Roles('TENANT_ADMIN', 'OPERATOR')
  @Post()
  create(@Body() dto: CreateDeliveryDto) {
    return this.deliveryService.create(dto);
  }

  @Get()
  findAll(
    @Query('status') status?: DeliveryStatus,
    @Query('unitId') unitId?: string,
    @Query('condominiumId') condominiumId?: string,
  ) {
    return this.deliveryService.findAll({ status, unitId, condominiumId });
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.deliveryService.findOne(id);
  }

  @Roles('TENANT_ADMIN', 'OPERATOR')
  @Post(':id/mark-stored')
  markStored(@Param('id') id: string) {
    return this.deliveryService.markStored(id);
  }

  @Roles('TENANT_ADMIN', 'OPERATOR')
  @Post(':id/regenerate-pickup-link')
  regeneratePickupLink(@Param('id') id: string) {
    return this.deliveryService.regeneratePickupLink(id);
  }

  @Roles('TENANT_ADMIN', 'OPERATOR')
  @Post(':id/cancel')
  cancel(@Param('id') id: string) {
    return this.deliveryService.cancel(id);
  }
}
