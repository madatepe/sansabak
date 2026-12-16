import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { Role, SubmissionStatus } from '@prisma/client';
import { JwtAuthGuard, RolesGuard } from '../auth/guards';
import { CurrentUser, Roles } from '../common/decorators';
import { AuthUser } from '../common/auth.types';
import { OpsService } from './ops.service';
import { DrawEngineService } from '../draws/draw-engine.service';

@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
export class OpsController {
  constructor(
    private ops: OpsService,
    private engine: DrawEngineService,
  ) {}

  @Get('admin/dashboard')
  @Roles(Role.PLATFORM_ADMIN, Role.TENANT_ADMIN, Role.INVESTOR)
  dashboard(@CurrentUser() user: AuthUser) {
    return this.ops.dashboard(user);
  }

  @Get('admin/submissions')
  @Roles(Role.PLATFORM_ADMIN, Role.TENANT_ADMIN)
  submissions(@CurrentUser() user: AuthUser) {
    return this.ops.submissions(user);
  }

  @Post('admin/submissions/:id/review')
  @Roles(Role.PLATFORM_ADMIN)
  review(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() body: { status: SubmissionStatus }) {
    return this.ops.review(user, id, body.status);
  }

  @Post('admin/submissions/:id/plan')
  @Roles(Role.PLATFORM_ADMIN)
  plan(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() body: any) {
    return this.ops.plan(user, id, body);
  }

  @Get('admin/partners')
  @Roles(Role.PLATFORM_ADMIN, Role.INVESTOR)
  partners(@CurrentUser() user: AuthUser) {
    return this.ops.partners(user);
  }

  @Get('admin/people')
  @Roles(Role.PLATFORM_ADMIN, Role.TENANT_ADMIN)
  people(@CurrentUser() user: AuthUser) {
    return this.ops.people(user);
  }

  @Get('admin/deliveries')
  @Roles(Role.PLATFORM_ADMIN, Role.TENANT_ADMIN)
  deliveries(@CurrentUser() user: AuthUser) {
    return this.ops.deliveries(user);
  }

  @Post('admin/deliveries/:drawId/complete')
  @Roles(Role.PLATFORM_ADMIN, Role.TENANT_ADMIN)
  deliver(@CurrentUser() user: AuthUser, @Param('drawId') drawId: string) {
    return this.ops.markDelivered(user, drawId);
  }

  @Get('admin/logs')
  @Roles(Role.PLATFORM_ADMIN, Role.TENANT_ADMIN, Role.FINANCE, Role.FINANCE_APPROVER, Role.INVESTOR, Role.AUDITOR)
  logs(@CurrentUser() user: AuthUser) {
    return this.ops.logs(user);
  }

  @Get('admin/tenants')
  @Roles(Role.PLATFORM_ADMIN)
  tenants(@CurrentUser() user: AuthUser) {
    return this.ops.listTenants(user);
  }

  @Patch('admin/tenant')
  @Roles(Role.PLATFORM_ADMIN, Role.TENANT_ADMIN)
  updateTenant(@CurrentUser() user: AuthUser, @Body() body: any) {
    return this.ops.updateTenant(user, body);
  }

  @Get('admin/tenant')
  @Roles(Role.PLATFORM_ADMIN, Role.TENANT_ADMIN)
  tenant(@CurrentUser() user: AuthUser) {
    return this.ops.tenantSettings(user);
  }

  @Post('admin/draws')
  @Roles(Role.TENANT_ADMIN)
  createDraw(@CurrentUser() user: AuthUser, @Body() body: any) {
    return this.ops.createTenantDraw(user, body);
  }

  @Post('admin/draws/:id/fill')
  @Roles(Role.PLATFORM_ADMIN, Role.TENANT_ADMIN)
  async fill(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    const filled = await this.ops.demoFill(user, id);
    await this.engine.finishIfFull(id);
    return filled;
  }

  @Get('finance/summary')
  @Roles(Role.FINANCE, Role.FINANCE_APPROVER, Role.INVESTOR, Role.AUDITOR, Role.PLATFORM_ADMIN)
  summary(@CurrentUser() user: AuthUser) {
    return this.ops.financeSummary(user);
  }

  @Get('finance/payments')
  @Roles(Role.FINANCE, Role.FINANCE_APPROVER)
  payments(@CurrentUser() user: AuthUser) {
    return this.ops.payments(user);
  }

  @Post('finance/withdrawals/:id/prepare')
  @Roles(Role.FINANCE)
  prepW(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.ops.prepareWithdraw(user, id);
  }

  @Post('finance/withdrawals/:id/approve')
  @Roles(Role.FINANCE_APPROVER)
  apprW(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.ops.approveWithdraw(user, id);
  }

  @Post('finance/payouts/:id/prepare')
  @Roles(Role.FINANCE)
  prepP(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.ops.preparePayout(user, id);
  }

  @Post('finance/payouts/:id/approve')
  @Roles(Role.FINANCE_APPROVER)
  apprP(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.ops.approvePayout(user, id);
  }

  @Get('finance/ledger')
  @Roles(Role.FINANCE, Role.FINANCE_APPROVER, Role.AUDITOR, Role.PLATFORM_ADMIN)
  ledger(@CurrentUser() user: AuthUser) {
    return this.ops.ledger(user);
  }

  @Get('supplier/home')
  @Roles(Role.SUPPLIER)
  supplier(@CurrentUser() user: AuthUser) {
    return this.ops.supplierHome(user);
  }

  @Post('supplier/submissions')
  @Roles(Role.SUPPLIER)
  submit(@CurrentUser() user: AuthUser, @Body() body: any) {
    return this.ops.submitProduct(user, body);
  }
}
