import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Roles } from '../auth/decorators/roles.decorator';
import { LockerService } from './locker.service';
import { CreateLockerDto } from './dto/create-locker.dto';
import { UpdateLockerDto } from './dto/update-locker.dto';
import { CreateCompartmentDto } from './dto/create-compartment.dto';
import { UpdateCompartmentDto } from './dto/update-compartment.dto';
import { SetLockerStatusDto } from './dto/set-locker-status.dto';

@Controller()
export class LockerController {
  constructor(private readonly lockerService: LockerService) {}

  @Roles('TENANT_ADMIN')
  @Post('lockers')
  createLocker(@Body() dto: CreateLockerDto) {
    return this.lockerService.createLocker(dto);
  }

  @Get('lockers')
  findAllLockers(@Query('condominiumId') condominiumId?: string) {
    return this.lockerService.findAllLockers(condominiumId);
  }

  @Get('lockers/:id')
  findLocker(@Param('id') id: string) {
    return this.lockerService.findLocker(id);
  }

  @Roles('TENANT_ADMIN')
  @Patch('lockers/:id')
  updateLocker(@Param('id') id: string, @Body() dto: UpdateLockerDto) {
    return this.lockerService.updateLocker(id, dto);
  }

  @Roles('TENANT_ADMIN')
  @Delete('lockers/:id')
  removeLocker(@Param('id') id: string) {
    return this.lockerService.removeLocker(id);
  }

  @Roles('TENANT_ADMIN', 'OPERATOR')
  @Patch('lockers/:id/status')
  setLockerStatus(@Param('id') id: string, @Body() dto: SetLockerStatusDto) {
    return this.lockerService.setStatus(id, dto.status);
  }

  @Roles('TENANT_ADMIN')
  @Post('lockers/:lockerId/compartments')
  createCompartment(
    @Param('lockerId') lockerId: string,
    @Body() dto: CreateCompartmentDto,
  ) {
    return this.lockerService.createCompartment(lockerId, dto);
  }

  @Get('compartments/:id')
  findCompartment(@Param('id') id: string) {
    return this.lockerService.findCompartment(id);
  }

  @Roles('TENANT_ADMIN')
  @Patch('compartments/:id')
  updateCompartment(
    @Param('id') id: string,
    @Body() dto: UpdateCompartmentDto,
  ) {
    return this.lockerService.updateCompartment(id, dto);
  }

  @Roles('TENANT_ADMIN')
  @Delete('compartments/:id')
  removeCompartment(@Param('id') id: string) {
    return this.lockerService.removeCompartment(id);
  }

  @Roles('TENANT_ADMIN', 'OPERATOR')
  @Post('compartments/:id/open')
  openCompartment(@Param('id') id: string) {
    return this.lockerService.openCompartment(id);
  }
}
