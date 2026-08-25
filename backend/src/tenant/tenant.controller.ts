import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { Roles } from '../auth/decorators/roles.decorator';
import { TenantContext } from './tenant-context';
import { TenantService } from './tenant.service';
import { CreateTenantDto } from './dto/create-tenant.dto';
import { ChangePlanDto } from './dto/change-plan.dto';

@Controller('tenants')
@Roles('SUPER_ADMIN')
export class TenantController {
  constructor(
    private readonly tenantService: TenantService,
    private readonly tenantContext: TenantContext,
  ) {}

  @Post()
  create(@Body() dto: CreateTenantDto) {
    return this.tenantService.createTenant(dto);
  }

  @Get()
  findAll() {
    return this.tenantService.findAll();
  }

  @Patch(':id/plan')
  changePlan(@Param('id') id: string, @Body() dto: ChangePlanDto) {
    return this.tenantService.changePlan(id, dto.planCode);
  }

  /** Qualquer staff do próprio tenant pode ver o plano dele. */
  @Roles('TENANT_ADMIN', 'OPERATOR')
  @Get('me/subscription')
  getMySubscription() {
    return this.tenantService.getSubscription(
      this.tenantContext.requireTenantId(),
    );
  }
}
