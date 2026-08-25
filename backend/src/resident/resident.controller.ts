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
import { ResidentService } from './resident.service';
import { CreateResidentDto } from './dto/create-resident.dto';
import { UpdateResidentDto } from './dto/update-resident.dto';

@Controller('residents')
export class ResidentController {
  constructor(private readonly residentService: ResidentService) {}

  @Roles('TENANT_ADMIN', 'OPERATOR')
  @Post()
  create(@Body() dto: CreateResidentDto) {
    return this.residentService.create(dto);
  }

  @Get()
  findAllByUnit(@Query('unitId') unitId: string) {
    return this.residentService.findAllByUnit(unitId);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.residentService.findOne(id);
  }

  @Roles('TENANT_ADMIN', 'OPERATOR')
  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateResidentDto) {
    return this.residentService.update(id, dto);
  }

  @Roles('TENANT_ADMIN', 'OPERATOR')
  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.residentService.remove(id);
  }
}
