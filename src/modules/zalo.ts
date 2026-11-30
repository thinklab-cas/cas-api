import { Injectable, UnauthorizedException } from '@nestjs/common';
import { AppConfig } from '../common/config';

export interface ZaloProfile { id: string; name: string; avatar: string }

/** Xác minh Zalo access token với Zalo Graph API. KHÔNG tin zaloId do client gửi. */
@Injectable()
export class ZaloService {
  constructor(private cfg: AppConfig) {}
  async verify(accessToken: string, hint?: { name?: string; avatar?: string }): Promise<ZaloProfile> {
    if (this.cfg.zaloMock) {
      // Chế độ phát triển: token dạng "mock:<id>". Bị cấm khi NODE_ENV=production (xem AppConfig).
      const m = /^mock:([A-Za-z0-9_-]{1,40})$/.exec(accessToken);
      if (!m) throw new UnauthorizedException({ code: 'ZALO_INVALID', message: 'Mã Zalo (chế độ thử) không hợp lệ' });
      return { id: `mock-${m[1]}`, name: hint?.name ?? `Người dùng thử ${m[1]}`, avatar: hint?.avatar ?? '' };
    }
    const u = new URL(this.cfg.zaloGraphUrl);
    u.searchParams.set('fields', 'id,name,picture');
    try {
      const r = await fetch(u, { headers: { access_token: accessToken }, signal: AbortSignal.timeout(8000) });
      const j: any = await r.json();
      if (!r.ok || j.error || !j.id) throw new Error('invalid');
      return { id: String(j.id), name: String(j.name ?? ''), avatar: String(j.picture?.data?.url ?? '') };
    } catch {
      throw new UnauthorizedException({ code: 'ZALO_INVALID', message: 'Không xác minh được tài khoản Zalo. Vui lòng mở lại ứng dụng.' });
    }
  }
}
