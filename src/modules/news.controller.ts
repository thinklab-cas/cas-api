import { Body, Controller, Delete, Get, Param, Post, Put, Query, Req, UseGuards } from '@nestjs/common';
import { ADMIN_PERMISSIONS, newsSchema } from '@cas/shared';
import { randomBytes } from 'crypto';
import { AdminGuard, Roles } from '../common/guards';
import { PrismaService } from '../common/prisma.service';
import { cleanHtml } from '../common/sanitize';
import { pageParams, parseWith, toId } from '../common/zod';
import { slug } from './crud.controller';

@Controller('admin/news')
@UseGuards(AdminGuard)
@Roles(...ADMIN_PERMISSIONS.content)
export class NewsAdminController {
  constructor(private prisma: PrismaService) {}
  private data(body: unknown) {
    const d = parseWith(newsSchema, body);
    const publishAt = d.status === 'PUBLISHED' ? (d.publishAt ? new Date(d.publishAt) : new Date()) : d.publishAt ? new Date(d.publishAt) : null;
    return { ...d, contentHtml: cleanHtml(d.contentHtml), publishAt };
  }
  @Get()
  async list(@Query() q: any) {
    const where: any = {};
    if (q.q) where.title = { contains: String(q.q), mode: 'insensitive' };
    if (q.status) where.status = q.status;
    if (q.categoryId) where.categoryId = Number(q.categoryId);
    const { page, pageSize, skip, take } = pageParams(q);
    const [items, total] = await Promise.all([
      this.prisma.news.findMany({ where, skip, take, orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }], select: { id: true, title: true, status: true, isPinned: true, isMock: true, publishAt: true, createdAt: true, category: { select: { id: true, name: true } } } }),
      this.prisma.news.count({ where }),
    ]);
    return { items, total, page, pageSize };
  }
  @Get(':id') one(@Param('id') id: string) { return this.prisma.news.findUniqueOrThrow({ where: { id: toId(id) } }); }
  @Post()
  create(@Body() b: unknown, @Req() req: any) {
    const d = this.data(b);
    return this.prisma.news.create({ data: { ...d, slug: `${slug(d.title)}-${randomBytes(3).toString('hex')}`, authorId: req.user.id } });
  }
  @Put(':id')
  update(@Param('id') id: string, @Body() b: unknown) {
    // Sửa bài mock = thành nội dung thật.
    return this.prisma.news.update({ where: { id: toId(id) }, data: { ...this.data(b), isMock: false } });
  }
  @Delete(':id') async remove(@Param('id') id: string) { await this.prisma.news.delete({ where: { id: toId(id) } }); return { ok: true }; }
}
