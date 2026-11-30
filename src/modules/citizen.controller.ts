import { Body, Controller, Get, NotFoundException, Param, Patch, Post, Put, Req, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { CitizenMe, FeedbackDto, citizenProfileSchema, feedbackCreateSchema, hamletSelectSchema, maskNationalId } from '@cas/shared';
import { randomBytes } from 'crypto';
import { CryptoService } from '../common/crypto.service';
import { CitizenGuard, ProfileCompleteGuard } from '../common/guards';
import { PrismaService } from '../common/prisma.service';
import { plain } from '../common/sanitize';
import { parseWith, toId } from '../common/zod';

@Controller('me')
@UseGuards(CitizenGuard)
export class CitizenController {
  constructor(private prisma: PrismaService, private crypto: CryptoService) {}

  private async view(id: number): Promise<CitizenMe> {
    const c = await this.prisma.citizen.findUniqueOrThrow({ where: { id }, include: { hamlet: true } });
    const unseen = await this.prisma.feedback.count({ where: { citizenId: id, status: 'REPLIED', citizenSeenAt: null } });
    return {
      id: c.id, zaloName: c.zaloName, fullName: c.fullName, phone: c.phone, nationalIdMasked: maskNationalId(c.nationalIdLast4), address: c.address,
      hamletId: c.hamletId, hamletName: c.hamlet?.name ?? null, profileComplete: !!c.profileCompletedAt, unseenReplies: unseen,
    };
  }
  @Get() me(@Req() req: any) { return this.view(req.citizen.id); }

  @Patch('hamlet')
  async setHamlet(@Body() body: unknown, @Req() req: any) {
    const { hamletId } = parseWith(hamletSelectSchema, body);
    await this.prisma.hamlet.findFirstOrThrow({ where: { id: hamletId, enabled: true } });
    await this.prisma.citizen.update({ where: { id: req.citizen.id }, data: { hamletId } });
    return this.view(req.citizen.id);
  }

  @Put('profile')
  async profile(@Body() body: unknown, @Req() req: any) {
    const d = parseWith(citizenProfileSchema, body);
    await this.prisma.hamlet.findFirstOrThrow({ where: { id: d.hamletId, enabled: true } });
    const now = new Date();
    await this.prisma.citizen.update({
      where: { id: req.citizen.id },
      data: {
        fullName: plain(d.fullName), phone: d.phone, address: plain(d.address), hamletId: d.hamletId,
        nationalIdEnc: this.crypto.encrypt(d.nationalId), nationalIdLast4: d.nationalId.slice(-4),
        consentAt: req.citizen.consentAt ?? now, profileCompletedAt: now,
      },
    });
    return this.view(req.citizen.id);
  }

  @Get('feedbacks')
  async myFeedbacks(@Req() req: any): Promise<{ items: FeedbackDto[] }> {
    const rows = await this.prisma.feedback.findMany({ where: { citizenId: req.citizen.id }, orderBy: { createdAt: 'desc' }, include: { category: true, attachments: { include: { upload: true } } }, take: 100 });
    return { items: rows.map(this.dto) };
  }
  @Get('feedbacks/:id')
  async myFeedback(@Param('id') id: string, @Req() req: any): Promise<FeedbackDto> {
    const f = await this.prisma.feedback.findFirst({ where: { id: toId(id), citizenId: req.citizen.id }, include: { category: true, attachments: { include: { upload: true } } } });
    if (!f) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Không tìm thấy phản ánh' });
    if (f.status === 'REPLIED' && !f.citizenSeenAt) await this.prisma.feedback.update({ where: { id: f.id }, data: { citizenSeenAt: new Date() } });
    return this.dto(f);
  }

  @Post('feedbacks')
  @UseGuards(ProfileCompleteGuard)
  @Throttle({ default: { limit: 5, ttl: 600_000 } })
  async create(@Body() body: unknown, @Req() req: any) {
    const d = parseWith(feedbackCreateSchema, body);
    if (d.categoryId) await this.prisma.feedbackCategory.findFirstOrThrow({ where: { id: d.categoryId, enabled: true } });
    const ups = d.uploadIds.length ? await this.prisma.upload.findMany({ where: { id: { in: d.uploadIds }, kind: 'feedback', attachments: { none: {} } } }) : [];
    if (ups.length !== d.uploadIds.length) throw new NotFoundException({ code: 'UPLOAD_INVALID', message: 'Một số ảnh đính kèm không hợp lệ, vui lòng chọn lại' });
    const code = `PA-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${randomBytes(2).toString('hex').toUpperCase()}`;
    const f = await this.prisma.feedback.create({
      data: {
        code, citizenId: req.citizen.id, hamletId: req.citizen.hamletId, title: plain(d.title), categoryId: d.categoryId ?? null, content: plain(d.content),
        location: plain(d.location), lat: d.lat ?? null, lng: d.lng ?? null, isAnonymous: d.isAnonymous,
        attachments: { create: ups.map((u) => ({ uploadId: u.id })) },
      },
    });
    return { id: f.id, code: f.code };
  }

  private dto = (f: any): FeedbackDto => ({
    id: f.id, code: f.code, title: f.title, category: f.category?.name ?? null, content: f.content, location: f.location, status: f.status,
    replyContent: f.status === 'REPLIED' || f.status === 'CLOSED' ? f.replyContent : '', repliedAt: f.repliedAt, createdAt: f.createdAt,
    attachments: (f.attachments ?? []).map((a: any) => `/uploads/${a.upload.fileName}`),
  });
}
