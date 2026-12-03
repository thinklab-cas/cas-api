import { Body, Controller, Get, HttpCode, Post, Req, UnauthorizedException, UseGuards } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Throttle } from '@nestjs/throttler';
import { changePasswordSchema, loginSchema, zaloLoginSchema } from '@cas/shared';
import * as argon2 from 'argon2';
import { createHash } from 'crypto';
import { z } from 'zod';
import { AuditService } from '../common/audit.service';
import { AppConfig } from '../common/config';
import { AdminGuard, AllowMustChange } from '../common/guards';
import { PrismaService } from '../common/prisma.service';
import { ZodPipe } from '../common/zod';
import { ZaloService } from './zalo';

const MAX_FAILS = 5;
const LOCK_MIN = 15;
const sha = (s: string) => createHash('sha256').update(s).digest('hex');

@Controller('auth')
export class AuthController {
  constructor(
    private prisma: PrismaService, private jwt: JwtService, private cfg: AppConfig,
    private audit: AuditService, private zalo: ZaloService,
  ) {}

  private async issue(u: { id: number; role: string }) {
    const accessToken = await this.jwt.signAsync({ sub: String(u.id), typ: 'admin', role: u.role }, { secret: this.cfg.jwtAccessSecret, expiresIn: this.cfg.jwtAccessTtl });
    const refreshToken = await this.jwt.signAsync({ sub: String(u.id), typ: 'refresh' }, { secret: this.cfg.jwtRefreshSecret, expiresIn: this.cfg.jwtRefreshTtl, jwtid: Math.random().toString(36).slice(2) });
    await this.prisma.adminUser.update({ where: { id: u.id }, data: { refreshTokenHash: sha(refreshToken) } });
    return { accessToken, refreshToken };
  }

  @Post('login')
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async login(@Body(new ZodPipe(loginSchema)) b: { username: string; password: string }, @Req() req: any) {
    const u = await this.prisma.adminUser.findUnique({ where: { username: b.username.toLowerCase() } });
    const bad = new UnauthorizedException({ code: 'BAD_CREDENTIALS', message: 'Tên đăng nhập hoặc mật khẩu không đúng' });
    if (!u || !u.active) {
      await this.audit.log({ username: b.username, action: 'LOGIN_FAIL', entity: 'auth', ip: req.ip });
      throw bad;
    }
    if (u.lockedUntil && u.lockedUntil > new Date()) {
      throw new UnauthorizedException({ code: 'LOCKED', message: `Tài khoản tạm khóa do đăng nhập sai nhiều lần. Vui lòng thử lại sau ${LOCK_MIN} phút.` });
    }
    const ok = await argon2.verify(u.passwordHash, b.password).catch(() => false);
    if (!ok) {
      const fails = u.failedAttempts + 1;
      await this.prisma.adminUser.update({
        where: { id: u.id },
        data: fails >= MAX_FAILS ? { failedAttempts: 0, lockedUntil: new Date(Date.now() + LOCK_MIN * 60_000) } : { failedAttempts: fails },
      });
      await this.audit.log({ userId: u.id, username: u.username, action: 'LOGIN_FAIL', entity: 'auth', ip: req.ip });
      throw bad;
    }
    await this.prisma.adminUser.update({ where: { id: u.id }, data: { failedAttempts: 0, lockedUntil: null, lastLoginAt: new Date() } });
    await this.audit.log({ userId: u.id, username: u.username, action: 'LOGIN', entity: 'auth', ip: req.ip });
    return { ...(await this.issue(u)), user: await this.meOf(u.id) };
  }

  @Post('refresh')
  @HttpCode(200)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  async refresh(@Body(new ZodPipe(z.object({ refreshToken: z.string().min(10) }))) b: { refreshToken: string }) {
    let p: any;
    try { p = await this.jwt.verifyAsync(b.refreshToken, { secret: this.cfg.jwtRefreshSecret }); } catch { throw new UnauthorizedException({ code: 'UNAUTHENTICATED', message: 'Phiên đăng nhập đã hết hạn' }); }
    const u = await this.prisma.adminUser.findUnique({ where: { id: Number(p.sub) } });
    if (p.typ !== 'refresh' || !u || !u.active || u.refreshTokenHash !== sha(b.refreshToken)) {
      throw new UnauthorizedException({ code: 'UNAUTHENTICATED', message: 'Phiên đăng nhập đã hết hạn' });
    }
    return { ...(await this.issue(u)), user: await this.meOf(u.id) };
  }

  @Post('logout')
  @HttpCode(200)
  @UseGuards(AdminGuard)
  @AllowMustChange()
  async logout(@Req() req: any) {
    await this.prisma.adminUser.update({ where: { id: req.user.id }, data: { refreshTokenHash: '' } });
    return { ok: true };
  }

  @Get('me')
  @UseGuards(AdminGuard)
  @AllowMustChange()
  meEndpoint(@Req() req: any) { return req.user; }

  @Post('change-password')
  @HttpCode(200)
  @UseGuards(AdminGuard)
  @AllowMustChange()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async changePassword(@Body(new ZodPipe(changePasswordSchema)) b: { currentPassword: string; newPassword: string }, @Req() req: any) {
    const u = await this.prisma.adminUser.findUniqueOrThrow({ where: { id: req.user.id } });
    if (!(await argon2.verify(u.passwordHash, b.currentPassword).catch(() => false))) {
      throw new UnauthorizedException({ code: 'BAD_CREDENTIALS', message: 'Mật khẩu hiện tại không đúng' });
    }
    if (b.currentPassword === b.newPassword) {
      throw new UnauthorizedException({ code: 'SAME_PASSWORD', message: 'Mật khẩu mới phải khác mật khẩu cũ' });
    }
    await this.prisma.adminUser.update({ where: { id: u.id }, data: { passwordHash: await argon2.hash(b.newPassword), mustChangePassword: false } });
    await this.audit.log({ userId: u.id, username: u.username, action: 'CHANGE_PASSWORD', entity: 'auth', ip: req.ip });
    return { ...(await this.issue(u)), user: { ...(await this.meOf(u.id)), mustChangePassword: false } };
  }

  /** Người dân đăng nhập bằng Zalo: backend tự xác minh token với Zalo. */
  @Post('zalo')
  @HttpCode(200)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  async zaloLogin(@Body(new ZodPipe(zaloLoginSchema)) b: { accessToken: string; name?: string; avatar?: string }) {
    const prof = await this.zalo.verify(b.accessToken, b);
    const c = await this.prisma.citizen.upsert({
      where: { zaloId: prof.id },
      create: { zaloId: prof.id, zaloName: prof.name, zaloAvatar: prof.avatar },
      update: { zaloName: prof.name || undefined, zaloAvatar: prof.avatar || undefined },
    });
    const token = await this.jwt.signAsync({ sub: String(c.id), typ: 'citizen' }, { secret: this.cfg.jwtAccessSecret, expiresIn: this.cfg.citizenTtl });
    return { token, needsHamlet: c.hamletId == null };
  }

  private async meOf(id: number) {
    const u = await this.prisma.adminUser.findUniqueOrThrow({ where: { id }, include: { roleDef: true } });
    return {
      id: u.id, username: u.username, fullName: u.fullName, role: u.role, mustChangePassword: u.mustChangePassword,
      roleName: u.roleDef?.name ?? '', perms: (u.roleDef?.permissions ?? {}) as Record<string, string[]>, scope: u.roleDef?.scope ?? 'ALL', hamletId: u.hamletId,
    };
  }
}
