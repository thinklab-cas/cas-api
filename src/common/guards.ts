import {
  CanActivate, ExecutionContext, ForbiddenException, Injectable, SetMetadata, UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { LEGACY_ROLE_PRESET, PermAction, Perms, ROLE_PRESETS, Role, can as canPerm } from '@cas/shared';
import { AppConfig } from './config';
import { FeatureService } from './features.service';
import { PrismaService } from './prisma.service';

export const ROLES_KEY = 'roles';
export const ALLOW_MUST_CHANGE = 'allowMustChange';
export const CAN_KEY = 'can';
/** Kiểm quyền theo ma trận module × hành động (backend). SUPER_ADMIN luôn đủ quyền. */
export const Can = (module: string, action: PermAction) => SetMetadata(CAN_KEY, { module, action });
export const SuperOnly = () => SetMetadata(ROLES_KEY, ['SUPER_ADMIN']);
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);
export const AllowMustChange = () => SetMetadata(ALLOW_MUST_CHANGE, true);

const bearer = (req: any): string => {
  const h: string = req.headers?.authorization ?? '';
  if (!h.startsWith('Bearer ')) throw new UnauthorizedException({ code: 'UNAUTHENTICATED', message: 'Bạn cần đăng nhập' });
  return h.slice(7);
};

/** Kiểm quyền động (dùng cho controller CRUD chung). */
export function assertCan(user: { role: Role; perms?: Perms }, module: string, action: PermAction) {
  if (user.role === 'SUPER_ADMIN') return;
  if (!canPerm(user.perms, module, action)) throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Bạn không có quyền thực hiện thao tác này' });
}

export function assertRole(user: { role: Role }, roles: readonly Role[]) {
  if (!roles.includes(user.role)) throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Bạn không có quyền thực hiện thao tác này' });
}

@Injectable()
export class AdminGuard implements CanActivate {
  constructor(private jwt: JwtService, private cfg: AppConfig, private prisma: PrismaService, private reflector: Reflector, private features: FeatureService) {}
  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest();
    let payload: any;
    try {
      payload = await this.jwt.verifyAsync(bearer(req), { secret: this.cfg.jwtAccessSecret });
    } catch (e) {
      if (e instanceof UnauthorizedException) throw e;
      throw new UnauthorizedException({ code: 'UNAUTHENTICATED', message: 'Phiên đăng nhập đã hết hạn' });
    }
    if (payload.typ !== 'admin') throw new UnauthorizedException({ code: 'UNAUTHENTICATED', message: 'Phiên đăng nhập không hợp lệ' });
    const user = await this.prisma.adminUser.findUnique({ where: { id: Number(payload.sub) }, include: { roleDef: true } });
    if (!user || !user.active) throw new UnauthorizedException({ code: 'UNAUTHENTICATED', message: 'Tài khoản không còn hiệu lực' });
    req.user = {
      id: user.id, username: user.username, fullName: user.fullName, role: user.role, mustChangePassword: user.mustChangePassword,
      roleDefId: user.roleDefId, roleName: user.roleDef?.name ?? '', perms: ((user.roleDef?.permissions ?? ROLE_PRESETS.find((r) => r.key === LEGACY_ROLE_PRESET[user.role])?.permissions ?? {}) as Perms),
      scope: (user.roleDef?.scope ?? 'ALL') as 'ALL' | 'HAMLET', hamletId: user.hamletId,
    };
    if (user.mustChangePassword && !this.reflector.getAllAndOverride(ALLOW_MUST_CHANGE, [ctx.getHandler(), ctx.getClass()])) {
      throw new ForbiddenException({ code: 'MUST_CHANGE_PASSWORD', message: 'Bạn cần đổi mật khẩu trong lần đăng nhập đầu tiên' });
    }
    const roles = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES_KEY, [ctx.getHandler(), ctx.getClass()]);
    if (roles?.length) assertRole(user, roles);
    const need = this.reflector.getAllAndOverride<{ module: string; action: PermAction } | undefined>(CAN_KEY, [ctx.getHandler(), ctx.getClass()]);
    if (need) {
      if (!(await this.features.isOn(need.module))) throw new ForbiddenException({ code: 'FEATURE_DISABLED', message: 'Tính năng này đang được tắt trong hệ thống' });
      assertCan(req.user, need.module, need.action);
    }
    return true;
  }
}

@Injectable()
export class CitizenGuard implements CanActivate {
  constructor(private jwt: JwtService, private cfg: AppConfig, private prisma: PrismaService) {}
  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest();
    let payload: any;
    try {
      payload = await this.jwt.verifyAsync(bearer(req), { secret: this.cfg.jwtAccessSecret });
    } catch (e) {
      if (e instanceof UnauthorizedException) throw e;
      throw new UnauthorizedException({ code: 'UNAUTHENTICATED', message: 'Phiên làm việc đã hết hạn, vui lòng mở lại ứng dụng' });
    }
    if (payload.typ !== 'citizen') throw new UnauthorizedException({ code: 'UNAUTHENTICATED', message: 'Phiên làm việc không hợp lệ' });
    const c = await this.prisma.citizen.findUnique({ where: { id: Number(payload.sub) } });
    if (!c) throw new UnauthorizedException({ code: 'UNAUTHENTICATED', message: 'Tài khoản không tồn tại' });
    req.citizen = c;
    return true;
  }
}

/** Chặn gửi phản ánh/tải ảnh khi người dân chưa hoàn tất thông tin cá nhân — kiểm tra ở BACKEND. */
@Injectable()
export class ProfileCompleteGuard implements CanActivate {
  constructor(private features: FeatureService) {}
  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    // Hành vi cũ (bắt buộc hồ sơ + CCCD) chỉ áp dụng khi bật tính năng "citizen_profile_gate"; pitching mới mặc định TẮT.
    if (!(await this.features.isOn('citizen_profile_gate'))) return true;
    const c = ctx.switchToHttp().getRequest().citizen;
    if (!c?.profileCompletedAt) {
      throw new ForbiddenException({ code: 'PROFILE_INCOMPLETE', message: 'Bạn cần hoàn thiện thông tin cá nhân trước khi gửi phản ánh' });
    }
    return true;
  }
}
