import { Body, Controller, Delete, Get, NotFoundException, Param, Post, Put, Query, Req, UseGuards, ForbiddenException } from '@nestjs/common';
import {
  adminServiceSchema, bannerSchema, cultureSiteSchema, departmentSchema, directorySchema, faqCategorySchema, faqSchema,
  feedbackCategorySchema, hamletSchema, hotlineSchema, legalDocSchema, menuItemSchema, newsCategorySchema, pledgeTemplateSchema,
  receptionScheduleSchema, receptionSiteSchema, timelineSchema, utilitySchema, type PermAction,
} from '@cas/shared';
import { ZodTypeAny } from 'zod';
import { FeatureService } from '../common/features.service';
import { AdminGuard, assertCan } from '../common/guards';
import { PrismaService } from '../common/prisma.service';
import { cleanHtml } from '../common/sanitize';
import { pageParams, parseWith, toId } from '../common/zod';

interface Res {
  model: string; schema: ZodTypeAny; module: string; search?: string[]; filters?: string[];
  orderBy: any; html?: string[]; noCreate?: boolean; noDelete?: boolean; hasPlaceholder?: boolean;
  transform?: (d: any) => any; include?: any;
}
const so = [{ sortOrder: 'asc' }, { id: 'asc' }];
/** Đăng ký các tài nguyên CRUD đơn giản. Đường dẫn: /api/admin/<resource>. */
export const RESOURCES: Record<string, Res> = {
  hamlets: { model: 'hamlet', schema: hamletSchema, module: 'hamlets', search: ['name', 'area', 'leaderName'], filters: ['area'], orderBy: so, hasPlaceholder: true, include: { officers: { select: { id: true, fullName: true } }, _count: { select: { citizens: true } } } },
  banners: { model: 'homeBanner', schema: bannerSchema, module: 'banners', search: ['title'], orderBy: so, hasPlaceholder: true },
  'menu-items': { model: 'homeMenuItem', schema: menuItemSchema, module: 'settings', orderBy: so, noCreate: true, noDelete: true },
  utilities: { model: 'utilityItem', schema: utilitySchema, module: 'utilities', orderBy: so },
  directory: { model: 'directoryEntry', schema: directorySchema, module: 'about', search: ['title', 'holderName'], orderBy: so, hasPlaceholder: true },
  timeline: { model: 'timelineEntry', schema: timelineSchema, module: 'timeline', search: ['label'], orderBy: so, html: ['contentHtml'], hasPlaceholder: true },
  'reception-sites': { model: 'receptionSite', schema: receptionSiteSchema, module: 'reception', search: ['name'], orderBy: so, hasPlaceholder: true },
  'reception-schedules': {
    model: 'receptionSchedule', schema: receptionScheduleSchema, module: 'reception', search: ['title', 'leaderName'], filters: ['kind', 'siteId'],
    orderBy: [{ kind: 'asc' }, { date: 'desc' }, { id: 'desc' }], hasPlaceholder: true, include: { site: { select: { id: true, name: true } } },
    transform: (d) => ({ ...d, date: d.date ? new Date(`${d.date}T00:00:00.000Z`) : null }),
  },
  'faq-categories': { model: 'faqCategory', schema: faqCategorySchema, module: 'faq', search: ['name'], orderBy: so },
  faqs: {
    model: 'faq', schema: faqSchema, module: 'faq', search: ['question'], filters: ['categoryId'], orderBy: [{ categoryId: 'asc' }, ...so],
    html: ['answerHtml'], hasPlaceholder: true, include: { category: { select: { id: true, name: true } } },
  },
  services: { model: 'adminService', schema: adminServiceSchema, module: 'procedures', search: ['name', 'summary'], orderBy: so, hasPlaceholder: true },
  departments: { model: 'department', schema: departmentSchema, module: 'settings', search: ['name'], orderBy: so },
  'culture-sites': { model: 'cultureSite', schema: cultureSiteSchema, module: 'culture', search: ['name'], orderBy: so, hasPlaceholder: true, include: { hamlet: { select: { id: true, name: true } } } },
  hotlines: { model: 'hotline', schema: hotlineSchema, module: 'hotlines', search: ['name'], orderBy: so, hasPlaceholder: true },
  'legal-docs': { model: 'legalDoc', schema: legalDocSchema, module: 'legal', search: ['title'], orderBy: so },
  'pledge-templates': { model: 'pledgeTemplate', schema: pledgeTemplateSchema, module: 'pledges', search: ['title'], orderBy: so, hasPlaceholder: true },
  'feedback-categories': { model: 'feedbackCategory', schema: feedbackCategorySchema, module: 'settings', search: ['name'], orderBy: so },
  'news-categories': {
    model: 'newsCategory', schema: newsCategorySchema, module: 'news', search: ['name'], orderBy: so,
    transform: (d) => ({ ...d, slug: slug(d.name) }),
  },
};
export const slug = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80) || 'muc';

const NAMES = Object.keys(RESOURCES).join('|');

@Controller('admin')
@UseGuards(AdminGuard)
export class CrudController {
  constructor(private prisma: PrismaService, private features: FeatureService) {}
  private async res(name: string, req: any, action: PermAction): Promise<[Res, any]> {
    const r = RESOURCES[name];
    if (!r) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Không tìm thấy dữ liệu' });
    assertCan(req.user, r.module, action);
    if (!(await this.features.isOn(r.module))) throw new ForbiddenException({ code: 'FEATURE_DISABLED', message: 'Tính năng này đang được tắt trong hệ thống' });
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
    const [r, m] = await this.res(name, req, 'view');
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
    const [r, m] = await this.res(name, req, 'view');
    const row = await m.findUnique({ where: { id: toId(id) }, include: r.include });
    if (!row) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Không tìm thấy dữ liệu' });
    return row;
  }

  @Post(`:resource(${NAMES})`)
  async create(@Param('resource') name: string, @Body() body: unknown, @Req() req: any) {
    const [r, m] = await this.res(name, req, 'create');
    if (r.noCreate) throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Mục này không cho thêm mới' });
    return m.create({ data: this.prep(r, body), include: r.include });
  }

  @Put(`:resource(${NAMES})/:id`)
  async update(@Param('resource') name: string, @Param('id') id: string, @Body() body: unknown, @Req() req: any) {
    const [r, m] = await this.res(name, req, 'edit');
    const data = this.prep(r, body);
    // Cán bộ đã chủ động sửa thì không còn là nội dung giữ chỗ.
    if (r.hasPlaceholder) data.isPlaceholder = false;
    return m.update({ where: { id: toId(id) }, data, include: r.include });
  }

  @Delete(`:resource(${NAMES})/:id`)
  async remove(@Param('resource') name: string, @Param('id') id: string, @Req() req: any) {
    const [r, m] = await this.res(name, req, 'edit');
    if (r.noDelete) throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Mục này không cho xóa, chỉ có thể tắt hiển thị' });
    await m.delete({ where: { id: toId(id) } });
    return { ok: true };
  }
}
