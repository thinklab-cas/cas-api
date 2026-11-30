import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable, tap } from 'rxjs';
import { PrismaService } from './prisma.service';

@Injectable()
export class AuditService {
  constructor(private prisma: PrismaService) {}
  async log(p: { userId?: number | null; username?: string; action: string; entity: string; entityId?: string; summary?: string; ip?: string }) {
    try {
      await this.prisma.auditLog.create({
        data: {
          userId: p.userId ?? null,
          username: p.username ?? '',
          action: p.action,
          entity: p.entity,
          entityId: p.entityId ?? '',
          summary: (p.summary ?? '').slice(0, 300),
          ip: p.ip ?? '',
        },
      });
    } catch {
      /* nhật ký không được làm hỏng nghiệp vụ */
    }
  }
}

/** Ghi nhật ký mọi thao tác thay đổi dữ liệu ở khu vực /api/admin (không ghi nội dung body để tránh lộ dữ liệu cá nhân). */
@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(private audit: AuditService) {}
  intercept(ctx: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = ctx.switchToHttp().getRequest();
    const method: string = req.method;
    const url: string = (req.originalUrl ?? req.url ?? '').split('?')[0];
    if (method === 'GET' || !url.startsWith('/api/admin/') || !req.user) return next.handle();
    return next.handle().pipe(
      tap(() => {
        const seg = url.replace('/api/admin/', '').split('/');
        this.audit.log({
          userId: req.user.id,
          username: req.user.username,
          action: method,
          entity: seg[0],
          entityId: req.params?.id ?? '',
          summary: `${method} ${url}`,
          ip: req.ip,
        });
      }),
    );
  }
}
