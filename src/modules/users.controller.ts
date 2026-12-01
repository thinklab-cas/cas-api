import { BadRequestException, Body, Controller, Delete, ForbiddenException, Get, Param, Post, Put, Req, UseGuards } from '@nestjs/common';
import { ADMIN_PERMISSIONS, adminUserCreateSchema, adminUserUpdateSchema } from '@cas/shared';
import * as argon2 from 'argon2';
import { AdminGuard, Roles } from '../common/guards';
import { PrismaService } from '../common/prisma.service';
import { parseWith, toId } from '../common/zod';

const safe = { id: true, username: true, fullName: true, role: true, active: true, mustChangePassword: true, lastLoginAt: true, createdAt: true };

@Controller('admin/users')
@UseGuards(AdminGuard)
@Roles(...ADMIN_PERMISSIONS.users)
export class UsersController {
  constructor(private prisma: PrismaService) {}
  /** ADMIN không được tạo/sửa tài khoản SUPER_ADMIN. */
  private guardRole(actor: { role: string }, target: string | undefined) {
    if (target === 'SUPER_ADMIN' && actor.role !== 'SUPER_ADMIN') throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Chỉ Quản trị kỹ thuật mới được thao tác tài khoản này' });
  }
  @Get() async list() { return { items: await this.prisma.adminUser.findMany({ select: safe, orderBy: { id: 'asc' } }) }; }
  @Post()
  async create(@Body() body: unknown, @Req() req: any) {
    const d = parseWith(adminUserCreateSchema, body);
    this.guardRole(req.user, d.role);
    return this.prisma.adminUser.create({
      data: { username: d.username.toLowerCase(), fullName: d.fullName, role: d.role, passwordHash: await argon2.hash(d.password), mustChangePassword: true },
      select: safe,
    });
  }
  @Put(':id')
  async update(@Param('id') id: string, @Body() body: unknown, @Req() req: any) {
    const uid = toId(id);
    const d = parseWith(adminUserUpdateSchema, body);
    const target = await this.prisma.adminUser.findUniqueOrThrow({ where: { id: uid } });
    this.guardRole(req.user, target.role);
    this.guardRole(req.user, d.role);
    if (uid === req.user.id && (d.active === false || (d.role && d.role !== target.role))) {
      throw new BadRequestException({ code: 'SELF', message: 'Không thể tự khóa hoặc đổi vai trò của chính mình' });
    }
    const data: any = { fullName: d.fullName, role: d.role, active: d.active };
    if (d.password) { data.passwordHash = await argon2.hash(d.password); data.mustChangePassword = true; data.refreshTokenHash = ''; }
    if (d.active === false) data.refreshTokenHash = '';
    return this.prisma.adminUser.update({ where: { id: uid }, data, select: safe });
  }
  @Delete(':id')
  async remove(@Param('id') id: string, @Req() req: any) {
    const uid = toId(id);
    if (uid === req.user.id) throw new BadRequestException({ code: 'SELF', message: 'Không thể xóa chính mình' });
    const t = await this.prisma.adminUser.findUniqueOrThrow({ where: { id: uid } });
    this.guardRole(req.user, t.role);
    await this.prisma.adminUser.update({ where: { id: uid }, data: { active: false, refreshTokenHash: '' } });
    return { ok: true, note: 'Tài khoản được vô hiệu hóa (giữ lại để đối chiếu nhật ký).' };
  }
}
