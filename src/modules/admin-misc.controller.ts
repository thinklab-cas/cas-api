import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';
import { AdminGuard, Can } from '../common/guards';
import { pageParams } from '../common/zod';

@Controller('admin/audit-logs')
@UseGuards(AdminGuard)
@Can('audit', 'view')
export class AuditController {
  constructor(private prisma: PrismaService) {}
  @Get()
  async list(@Query() q: any) {
    const where: any = {};
    if (q.entity) where.entity = String(q.entity);
    if (q.username) where.username = { contains: String(q.username), mode: 'insensitive' };
    if (q.action) where.action = String(q.action);
    if (q.from || q.to) where.createdAt = { ...(q.from ? { gte: new Date(q.from) } : {}), ...(q.to ? { lte: new Date(`${q.to}T23:59:59.999Z`) } : {}) };
    const { page, pageSize, skip, take } = pageParams(q, 30);
    const [items, total] = await Promise.all([this.prisma.auditLog.findMany({ where, skip, take, orderBy: { id: 'desc' } }), this.prisma.auditLog.count({ where })]);
    return { items, total, page, pageSize };
  }
}

@Controller('health')
export class HealthController {
  constructor(private prisma: PrismaService) {}
  @Get()
  async health() {
    await this.prisma.$queryRaw`SELECT 1`;
    return { status: 'ok', time: new Date().toISOString() };
  }
}
