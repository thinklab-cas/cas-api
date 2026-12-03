import { BadRequestException, Body, Controller, ForbiddenException, Get, Param, Post, Put, Delete, Req, UseGuards } from '@nestjs/common';
import { FEATURES, FEATURE_GROUPS, PERM_ACTIONS, PERM_MODULES, can as canPerm, featureToggleSchema, isFeatureOn, roleDefSchema, type Perms } from '@cas/shared';
import { randomBytes } from 'crypto';
import { FeatureService } from '../common/features.service';
import { AdminGuard, AllowMustChange, Can, SuperOnly } from '../common/guards';
import { PrismaService } from '../common/prisma.service';
import { parseWith, toId } from '../common/zod';

/** Quản lý tính năng hệ thống (Feature Toggle) — chỉ SUPER_ADMIN được bật/tắt. */
@Controller('admin/features')
@UseGuards(AdminGuard)
export class FeaturesController {
  constructor(private features: FeatureService, private prisma: PrismaService) {}

  /** Mọi tài khoản quản trị: trạng thái hiệu lực để dựng menu. */
  @Get('enabled')
  @AllowMustChange()
  async enabled() { return { features: await this.features.effective() }; }

  @Get()
  @SuperOnly()
  async list() {
    const flags = await this.features.flags();
    const rows = await this.prisma.featureFlag.findMany();
    const at = Object.fromEntries(rows.map((r) => [r.key, r.updatedAt]));
    return {
      groups: FEATURE_GROUPS,
      items: FEATURES.map((d) => ({ ...d, enabled: d.key in flags ? flags[d.key] : d.defaultState === 'ON', effective: isFeatureOn(flags, d.key), updatedAt: at[d.key] ?? null })),
    };
  }

  @Put(':key')
  @SuperOnly()
  async toggle(@Param('key') key: string, @Body() body: unknown, @Req() req: any) {
    const { enabled } = parseWith(featureToggleSchema, body);
    await this.features.set(key, enabled, req.user.id);
    return { ok: true, key, enabled };
  }
}

@Controller('admin/roles')
@UseGuards(AdminGuard)
@Can('accounts', 'view')
export class RolesController {
  constructor(private prisma: PrismaService) {}

  @Get()
  async list() {
    const roles = await this.prisma.roleDef.findMany({ orderBy: [{ system: 'desc' }, { id: 'asc' }], include: { _count: { select: { users: true } } } });
    return {
      items: roles.map((r) => ({ id: r.id, key: r.key, name: r.name, description: r.description, system: r.system, scope: r.scope, permissions: r.permissions, users: r._count.users })),
      modules: PERM_MODULES, actions: PERM_ACTIONS,
    };
  }

  /** Không được cấp quyền mà chính mình không có (chống leo thang đặc quyền). */
  private assertGrantable(user: any, perms: Perms) {
    if (user.role === 'SUPER_ADMIN') return;
    for (const [m, acts] of Object.entries(perms)) for (const a of acts) if (!canPerm(user.perms, m, a)) throw new ForbiddenException({ code: 'FORBIDDEN', message: `Bạn không thể cấp quyền "${m}/${a}" vì chính bạn không có quyền này` });
  }
  private clean(perms: Perms): Perms {
    const keys = new Set(PERM_MODULES.map((m) => m.key));
    return Object.fromEntries(Object.entries(perms).filter(([k, v]) => keys.has(k) && v.length).map(([k, v]) => [k, [...new Set(v)]]));
  }

  @Post()
  @Can('accounts', 'create')
  async create(@Body() body: unknown, @Req() req: any) {
    const d = parseWith(roleDefSchema, body);
    const permissions = this.clean(d.permissions as Perms);
    this.assertGrantable(req.user, permissions);
    return this.prisma.roleDef.create({ data: { key: `custom-${randomBytes(3).toString('hex')}`, name: d.name, description: d.description, scope: d.scope, permissions } });
  }

  @Put(':id')
  @Can('accounts', 'edit')
  async update(@Param('id') id: string, @Body() body: unknown, @Req() req: any) {
    const d = parseWith(roleDefSchema, body);
    const permissions = this.clean(d.permissions as Perms);
    this.assertGrantable(req.user, permissions);
    const cur = await this.prisma.roleDef.findUniqueOrThrow({ where: { id: toId(id) } });
    if (req.user.roleDefId === cur.id && req.user.role !== 'SUPER_ADMIN') throw new BadRequestException({ code: 'SELF', message: 'Không thể sửa quyền của chính vai trò mình đang dùng' });
    return this.prisma.roleDef.update({ where: { id: cur.id }, data: { name: d.name, description: d.description, scope: d.scope, permissions } });
  }

  @Delete(':id')
  @Can('accounts', 'edit')
  async remove(@Param('id') id: string) {
    const r = await this.prisma.roleDef.findUniqueOrThrow({ where: { id: toId(id) }, include: { _count: { select: { users: true } } } });
    if (r.system) throw new BadRequestException({ code: 'SYSTEM_ROLE', message: 'Vai trò hệ thống không được xóa' });
    if (r._count.users) throw new BadRequestException({ code: 'IN_USE', message: `Còn ${r._count.users} tài khoản đang dùng vai trò này` });
    await this.prisma.roleDef.delete({ where: { id: r.id } });
    return { ok: true };
  }
}
