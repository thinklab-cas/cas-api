import { BadRequestException, Body, Controller, Delete, ForbiddenException, Get, Param, Post, Put, Req, UseGuards } from '@nestjs/common';
import { ROLE_PRESETS, adminUserCreateSchema, adminUserUpdateSchema } from '@cas/shared';
import * as argon2 from 'argon2';
import { AdminGuard, Can } from '../common/guards';
import { PrismaService } from '../common/prisma.service';
import { parseWith, toId } from '../common/zod';

const safe = { id: true, username: true, fullName: true, role: true, roleDefId: true, hamletId: true, active: true, mustChangePassword: true, lastLoginAt: true, createdAt: true, roleDef: { select: { id: true, name: true, key: true, scope: true } }, hamlet: { select: { id: true, name: true } } };

@Controller('admin/users')
@UseGuards(AdminGuard)
@Can('accounts', 'view')
export class UsersController {
  constructor(private prisma: PrismaService) {}
  /** Chỉ SUPER_ADMIN được tạo/sửa tài khoản SUPER_ADMIN. */
  private guardRole(actor: { role: string }, target: string | undefined) {
    if (target === 'SUPER_ADMIN' && actor.role !== 'SUPER_ADMIN') throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Chỉ Quản trị kỹ thuật mới được thao tác tài khoản này' });
  }
  /** Vai trò (RoleDef) → giá trị enum cũ (tương thích). */
  private async legacyRole(roleDefId: number): Promise<'ADMIN' | 'EDITOR' | 'HANDLER'> {
    const r = await this.prisma.roleDef.findUniqueOrThrow({ where: { id: roleDefId } });
    return ROLE_PRESETS.find((p) => p.key === r.key)?.legacyRole ?? 'HANDLER';
  }
  @Get() async list() { return { items: await this.prisma.adminUser.findMany({ select: safe, orderBy: { id: 'asc' } }) }; }
  @Post()
  @Can('accounts', 'create')
  async create(@Body() body: unknown, @Req() req: any) {
    const d = parseWith(adminUserCreateSchema, body);
    this.guardRole(req.user, d.role);
    if (d.role !== 'SUPER_ADMIN' && !d.roleDefId) throw new BadRequestException({ code: 'VALIDATION', message: 'Vui lòng chọn vai trò', errors: { roleDefId: 'Vui lòng chọn vai trò' } });
    const role = d.role === 'SUPER_ADMIN' ? 'SUPER_ADMIN' : await this.legacyRole(d.roleDefId!);
    return this.prisma.adminUser.create({
      data: { username: d.username.toLowerCase(), fullName: d.fullName, role, roleDefId: d.role === 'SUPER_ADMIN' ? null : d.roleDefId, hamletId: d.hamletId ?? null, passwordHash: await argon2.hash(d.password), mustChangePassword: true },
      select: safe,
    });
  }
  @Put(':id')
  @Can('accounts', 'edit')
  async update(@Param('id') id: string, @Body() body: unknown, @Req() req: any) {
    const uid = toId(id);
    const d = parseWith(adminUserUpdateSchema, body);
    const target = await this.prisma.adminUser.findUniqueOrThrow({ where: { id: uid } });
    this.guardRole(req.user, target.role);
    this.guardRole(req.user, d.role);
    if (uid === req.user.id && (d.active === false || (d.roleDefId && d.roleDefId !== target.roleDefId) || (d.role && d.role !== target.role))) {
      throw new BadRequestException({ code: 'SELF', message: 'Không thể tự khóa hoặc đổi vai trò của chính mình' });
    }
    const data: any = { fullName: d.fullName, active: d.active, hamletId: d.hamletId };
    if (d.role) data.role = d.role;
    if (d.roleDefId) { data.roleDefId = d.roleDefId; if (target.role !== 'SUPER_ADMIN') data.role = await this.legacyRole(d.roleDefId); }
    if (d.password) { data.passwordHash = await argon2.hash(d.password); data.mustChangePassword = true; data.refreshTokenHash = ''; }
    if (d.active === false) data.refreshTokenHash = '';
    return this.prisma.adminUser.update({ where: { id: uid }, data, select: safe });
  }
  @Delete(':id')
  @Can('accounts', 'edit')
  async remove(@Param('id') id: string, @Req() req: any) {
    const uid = toId(id);
    if (uid === req.user.id) throw new BadRequestException({ code: 'SELF', message: 'Không thể xóa chính mình' });
    const t = await this.prisma.adminUser.findUniqueOrThrow({ where: { id: uid } });
    this.guardRole(req.user, t.role);
    await this.prisma.adminUser.update({ where: { id: uid }, data: { active: false, refreshTokenHash: '' } });
    return { ok: true, note: 'Tài khoản được vô hiệu hóa (giữ lại để đối chiếu nhật ký).' };
  }
}
