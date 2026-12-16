import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AuditService {
  constructor(private prisma: PrismaService) {}

  async log(tenantId: string, actor: string, area: string, action: string) {
    await this.prisma.auditLog.create({
      data: { tenantId, actor, area, action },
    });
  }
}
