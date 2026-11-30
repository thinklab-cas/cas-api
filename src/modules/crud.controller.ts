import { Body, Controller, Delete, Get, NotFoundException, Param, Post, Put, Query, Req, UseGuards, ForbiddenException } from '@nestjs/common';
import {
  ADMIN_PERMISSIONS, adminServiceSchema, bannerSchema, directorySchema, faqCategorySchema, faqSchema,
  feedbackCategorySchema, hamletSchema, menuItemSchema, newsCategorySchema, receptionScheduleSchema,
  receptionSiteSchema, timelineSchema, utilitySchema,
} from '@cas/shared';
import { ZodTypeAny } from 'zod';
import { AdminGuard, assertRole } from '../common/guards';
import { PrismaService } from '../common/prisma.service';
import { cleanHtml } from '../common/sanitize';
import { pageParams, parseWith, toId } from '../common/zod';

type Perm = keyof typeof ADMIN_PERMISSIONS;
interface Res {
  model: string; schema: ZodTypeAny; perm: Perm; search?: string[]; filters?: string[];
  orderBy: any; html?: string[]; noCreate?: boolean; noDelete?: boolean; hasPlaceholder?: boolean;
  transform?: (d: any) => any; include?: any;
}
const so = [{ sortOrder: 'asc' }, { id: 'asc' }];
/** Đăng ký các tài nguyên CRUD đơn giản. Đường dẫn: /api/admin/<resource>. */
export const RESOURCES: Record<string, Res> = {
  hamlets: { model: 'hamlet', schema: hamletSchema, perm: 'settings', search: ['name'], orderBy: so, hasPlaceholder: true },
  banners: { model: 'homeBanner', schema: bannerSchema, perm: 'content', search: ['title'], orderBy: so, hasPlaceholder: true },
  'menu-items': { model: 'homeMenuItem', schema: menuItemSchema, perm: 'settings', orderBy: so, noCreate: true, noDelete: true },
  utilities: { model: 'utilityItem', schema: utilitySchema, perm: 'settings', orderBy: so },
  directory: { model: 'directoryEntry', schema: directorySchema, perm: 'content', search: ['title', 'holderName'], orderBy: so, hasPlaceholder: true },
  timeline: { model: 'timelineEntry', schema: timelineSchema, perm: 'content', search: ['label'], orderBy: so, html: ['contentHtml'], hasPlaceholder: true },
  'reception-sites': { model: 'receptionSite', schema: receptionSiteSchema, perm: 'content', search: ['name'], orderBy: so, hasPlaceholder: true },
  'reception-schedules': {
    model: 'receptionSchedule', schema: receptionScheduleSchema, perm: 'content', search: ['title', 'leaderName'], filters: ['kind', 'siteId'],
    orderBy: [{ kind: 'asc' }, { date: 'desc' }, { id: 'desc' }], hasPlaceholder: true, include: { site: { select: { id: true, name: true } } },
    transform: (d) => ({ ...d, date: d.date ? new Date(`${d.date}T00:00:00.000Z`) : null }),
  },
  'faq-categories': { model: 'faqCategory', schema: faqCategorySchema, perm: 'content', search: ['name'], orderBy: so },
  faqs: {
    model: 'faq', schema: faqSchema, perm: 'content', search: ['question'], filters: ['categoryId'], orderBy: [{ categoryId: 'asc' }, ...so],
    html: ['answerHtml'], hasPlaceholder: true, include: { category: { select: { id: true, name: true } } },
  },
  services: { model: 'adminService', schema: adminServiceSchema, perm: 'content', search: ['name', 'summary'], orderBy: so, hasPlaceholder: true },
  'feedback-categories': { model: 'feedbackCategory', schema: feedbackCategorySchema, perm: 'settings', search: ['name'], orderBy: so },
  'news-categories': {
    model: 'newsCategory', schema: newsCategorySchema, perm: 'content', search: ['name'], orderBy: so,
    transform: (d) => ({ ...d, slug: slug(d.name) }),
  },
};
export const slug = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80) || 'muc';

const NAMES = Object.keys(RESOURCES).join('|');

@Controller('admin')
@UseGuards(AdminGuard)
export class CrudController {
  constructor(private prisma: PrismaService) {}
  private res(name: string, req: any): [Res, any] {
    const r = RESOURCES[name];
    if (!r) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Không tìm thấy dữ liệu' });
    assertRole(req.user, ADMIN_PERMISSIONS[r.perm]);
    return [r, (this.prisma as any)[r.model]];
  }
  private prep(r: Res, body: unknown) {
    let d: any = parseWith(r.schema, body);
    for (const f of r.html ?? []) if (typeof d[f] === 'string') d[f] = cleanHtml(d[f]);
    if (r.transform) d = r.transform(d);
    return d;
  }

  @Get(`:resource(${NAMES})`)
  async list(@Param('resource') name: string, @Query() q: any, @Req() req: any) {
    const [r, m] = this.res(name, req);
    const where: any = {};
    if (q.q && r.search) where.OR = r.search.map((f) => ({ [f]: { contains: String(q.q), mode: 'insensitive' } }));
    for (const f of r.filters ?? []) if (q[f] !== undefined && q[f] !== '') where[f] = /^\d+$/.test(q[f]) ? Number(q[f]) : q[f];
    if (q.all) return { items: await m.findMany({ where, orderBy: r.orderBy, include: r.include, take: 1000 }) };
    const { page, pageSize, skip, take } = pageParams(q);
    const [items, total] = await Promise.all([
      m.findMany({ where, orderBy: r.orderBy, include: r.include, skip, take }),
      m.count({ where }),
    ]);
    return { items, total, page, pageSize };
  }

  @Get(`:resource(${NAMES})/:id`)
  async one(@Param('resource') name: string, @Param('id') id: string, @Req() req: any) {
    const [r, m] = this.res(name, req);
    const row = await m.findUnique({ where: { id: toId(id) }, include: r.include });
    if (!row) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Không tìm thấy dữ liệu' });
    return row;
  }

  @Post(`:resource(${NAMES})`)
  async create(@Param('resource') name: string, @Body() body: unknown, @Req() req: any) {
    const [r, m] = this.res(name, req);
    if (r.noCreate) throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Mục này không cho thêm mới' });
    return m.create({ data: this.prep(r, body), include: r.include });
  }

  @Put(`:resource(${NAMES})/:id`)
  async update(@Param('resource') name: string, @Param('id') id: string, @Body() body: unknown, @Req() req: any) {
    const [r, m] = this.res(name, req);
    const data = this.prep(r, body);
    // Cán bộ đã chủ động sửa thì không còn là nội dung giữ chỗ.
    if (r.hasPlaceholder) data.isPlaceholder = false;
    return m.update({ where: { id: toId(id) }, data, include: r.include });
  }

  @Delete(`:resource(${NAMES})/:id`)
  async remove(@Param('resource') name: string, @Param('id') id: string, @Req() req: any) {
    const [r, m] = this.res(name, req);
    if (r.noDelete) throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Mục này không cho xóa, chỉ có thể tắt hiển thị' });
    await m.delete({ where: { id: toId(id) } });
    return { ok: true };
  }
}
