import { Controller, Get } from '@nestjs/common';
import { Roles } from '../auth/decorators/roles.decorator';
import { DashboardService } from './dashboard.service';

@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Roles('TENANT_ADMIN', 'OPERATOR')
  @Get('summary')
  getSummary() {
    return this.dashboardService.getTenantSummary();
  }

  @Roles('SUPER_ADMIN')
  @Get('admin-summary')
  getAdminSummary() {
    return this.dashboardService.getAdminSummary();
  }
}
