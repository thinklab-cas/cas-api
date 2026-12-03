import { CanActivate, ExecutionContext, ForbiddenException, Injectable, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { FEATURES, FEATURE_MAP, isFeatureOn } from '@cas/shared';
import { PrismaService } from './prisma.service';

export const FEATURE_KEY = 'feature';
/** Gắn lên controller/handler: chỉ hoạt động khi tính năng đang BẬT (kiểm ở backend, không chỉ ẩn menu). */
export const Feature = (key: string) => SetMetadata(FEATURE_KEY, key);

/** Trạng thái Feature Toggle: lấy từ bảng FeatureFlag, nhớ tạm vài giây và xóa ngay khi có thay đổi. */
@Injectable()
export class FeatureService {
  private cache: { at: number; flags: Record<string, boolean> } | null = null;
  constructor(private prisma: PrismaService) {}

  async flags(): Promise<Record<string, boolean>> {
    if (this.cache && Date.now() - this.cache.at < 3000) return this.cache.flags;
    const rows = await this.prisma.featureFlag.findMany();
    const flags: Record<string, boolean> = {};
    for (const r of rows) flags[r.key] = r.enabled;
    this.cache = { at: Date.now(), flags };
    return flags;
  }
  async isOn(key: string): Promise<boolean> { return isFeatureOn(await this.flags(), key); }
  /** Danh sách hiệu lực (đã tính tính năng cha) cho Admin/Mini App. */
  async effective(): Promise<Record<string, boolean>> {
    const f = await this.flags();
    return Object.fromEntries(FEATURES.map((d) => [d.key, isFeatureOn(f, d.key)]));
  }
  async set(key: string, enabled: boolean, userId: number | null) {
    const def = FEATURE_MAP[key];
    if (!def) throw new ForbiddenException({ code: 'UNKNOWN_FEATURE', message: 'Tính năng không tồn tại hoặc không thuộc phạm vi sản phẩm' });
    if (def.locked) throw new ForbiddenException({ code: 'FEATURE_LOCKED', message: 'Đây là tính năng lõi của hệ thống, không thể tắt' });
    await this.prisma.featureFlag.upsert({ where: { key }, update: { enabled, updatedById: userId }, create: { key, enabled, updatedById: userId } });
    this.cache = null;
  }
  invalidate() { this.cache = null; }
  /** Khởi tạo bản ghi cho mọi khóa trong registry (không ghi đè lựa chọn đã có). */
  async ensureDefaults() {
    for (const d of FEATURES) await this.prisma.featureFlag.upsert({ where: { key: d.key }, update: {}, create: { key: d.key, enabled: d.defaultState === 'ON' } });
    this.cache = null;
  }
}

/** Guard toàn cục: chặn mọi endpoint (admin lẫn public) của tính năng đang tắt. */
@Injectable()
export class FeatureGuard implements CanActivate {
  constructor(private reflector: Reflector, private features: FeatureService) {}
  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const key = this.reflector.getAllAndOverride<string | undefined>(FEATURE_KEY, [ctx.getHandler(), ctx.getClass()]);
    if (key && !(await this.features.isOn(key))) {
      throw new ForbiddenException({ code: 'FEATURE_DISABLED', message: 'Tính năng này đang được tắt trong hệ thống' });
    }
    return true;
  }
}
