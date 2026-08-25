import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { Roles } from '../auth/decorators/roles.decorator';
import { CondominiumService } from './condominium.service';
import { CreateCondominiumDto } from './dto/create-condominium.dto';
import { UpdateCondominiumDto } from './dto/update-condominium.dto';
import { CreateUnitDto } from './dto/create-unit.dto';
import { UpdateUnitDto } from './dto/update-unit.dto';

@Controller()
export class CondominiumController {
  constructor(private readonly condominiumService: CondominiumService) {}

  @Roles('TENANT_ADMIN', 'OPERATOR')
  @Post('condominiums')
  createCondominium(@Body() dto: CreateCondominiumDto) {
    return this.condominiumService.createCondominium(dto);
  }

  @Get('condominiums')
  findAllCondominiums() {
    return this.condominiumService.findAllCondominiums();
  }

  @Get('condominiums/:id')
  findCondominium(@Param('id') id: string) {
    return this.condominiumService.findCondominium(id);
  }

  @Roles('TENANT_ADMIN', 'OPERATOR')
  @Patch('condominiums/:id')
  updateCondominium(
    @Param('id') id: string,
    @Body() dto: UpdateCondominiumDto,
  ) {
    return this.condominiumService.updateCondominium(id, dto);
  }

  @Roles('TENANT_ADMIN')
  @Delete('condominiums/:id')
  removeCondominium(@Param('id') id: string) {
    return this.condominiumService.removeCondominium(id);
  }

  @Roles('TENANT_ADMIN', 'OPERATOR')
  @Post('condominiums/:condominiumId/units')
  createUnit(
    @Param('condominiumId') condominiumId: string,
    @Body() dto: CreateUnitDto,
  ) {
    return this.condominiumService.createUnit(condominiumId, dto);
  }

  @Get('condominiums/:condominiumId/units')
  findUnitsByCondominium(@Param('condominiumId') condominiumId: string) {
    return this.condominiumService.findUnitsByCondominium(condominiumId);
  }

  @Get('units/:id')
  findUnit(@Param('id') id: string) {
    return this.condominiumService.findUnit(id);
  }

  @Roles('TENANT_ADMIN', 'OPERATOR')
  @Patch('units/:id')
  updateUnit(@Param('id') id: string, @Body() dto: UpdateUnitDto) {
    return this.condominiumService.updateUnit(id, dto);
  }

  @Roles('TENANT_ADMIN')
  @Delete('units/:id')
  removeUnit(@Param('id') id: string) {
    return this.condominiumService.removeUnit(id);
  }
}
