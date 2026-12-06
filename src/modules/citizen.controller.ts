import { BadRequestException, Body, Controller, Get, NotFoundException, Param, Patch, Post, Put, Req, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  CITIZEN_STEP, CitizenMe, FeedbackDto, appointmentCreateSchema, citizenProfileSchema, feedbackCreateSchema, feedbackRateSchema, hamletSelectSchema, maskNationalId,
  pledgeSignSchema, questionCreateSchema, ratingCreateSchema,
} from '@cas/shared';
import { randomBytes } from 'crypto';
import { publishDueBroadcasts } from '../common/broadcast';
import { CryptoService } from '../common/crypto.service';
import { Feature } from '../common/features.service';
import { CitizenGuard, ProfileCompleteGuard } from '../common/guards';
import { PrismaService } from '../common/prisma.service';
import { plain } from '../common/sanitize';
import { addDays } from '../common/sla';
import { parseWith, toId } from '../common/zod';
import { SettingsService } from './settings.controller';
import { UploadsService } from './uploads';

@Controller('me')
@UseGuards(CitizenGuard)
export class CitizenController {
  constructor(private prisma: PrismaService, private crypto: CryptoService, private settings: SettingsService, private uploads: UploadsService) {}

  private async unreadNotices(citizen: { id: number; hamletId: number | null }) {
    await publishDueBroadcasts(this.prisma);
    return this.prisma.broadcast.count({
      where: { status: 'SENT', OR: [{ targetHamletId: null }, ...(citizen.hamletId ? [{ targetHamletId: citizen.hamletId }] : [])], reads: { none: { citizenId: citizen.id } } },
    });
  }
  private async view(id: number): Promise<CitizenMe> {
    const c = await this.prisma.citizen.findUniqueOrThrow({ where: { id }, include: { hamlet: true } });
    const unseen = await this.prisma.feedback.count({ where: { citizenId: id, status: 'REPLIED', citizenSeenAt: null } });
    return {
      id: c.id, zaloName: c.zaloName, fullName: c.fullName, phone: c.phone, nationalIdMasked: maskNationalId(c.nationalIdLast4), address: c.address,
      birthDate: c.birthDate ? c.birthDate.toISOString().slice(0, 10) : null,
      hamletId: c.hamletId, hamletName: c.hamlet?.name ?? null, profileComplete: !!c.profileCompletedAt, unseenReplies: unseen, unreadNotices: await this.unreadNotices(c),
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

  /** Thông tin cá nhân: họ tên, ngày sinh, địa chỉ, tổ dân phố. Không thu SĐT/CCCD. */
  @Put('profile')
  async profile(@Body() body: unknown, @Req() req: any) {
    const d = parseWith(citizenProfileSchema, body);
    await this.prisma.hamlet.findFirstOrThrow({ where: { id: d.hamletId, enabled: true } });
    const now = new Date();
    await this.prisma.citizen.update({
      where: { id: req.citizen.id },
      data: {
        fullName: plain(d.fullName), birthDate: new Date(`${d.birthDate}T00:00:00.000Z`), address: plain(d.address), hamletId: d.hamletId,
        profileCompletedAt: now,
      },
    });
    return this.view(req.citizen.id);
  }

  // ---------------- Phản ánh ----------------
  private feedbackInclude = { category: true, attachments: { include: { upload: true } } };
  @Get('feedbacks')
  @Feature('feedback')
  async myFeedbacks(@Req() req: any): Promise<{ items: FeedbackDto[] }> {
    const rows = await this.prisma.feedback.findMany({ where: { citizenId: req.citizen.id }, orderBy: { createdAt: 'desc' }, include: this.feedbackInclude, take: 100 });
    return { items: rows.map(this.dto) };
  }
  @Get('feedbacks/:id')
  @Feature('feedback')
  async myFeedback(@Param('id') id: string, @Req() req: any): Promise<FeedbackDto> {
    const f = await this.prisma.feedback.findFirst({ where: { id: toId(id), citizenId: req.citizen.id }, include: this.feedbackInclude });
    if (!f) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Không tìm thấy phản ánh' });
    if (f.status === 'REPLIED' && !f.citizenSeenAt) await this.prisma.feedback.update({ where: { id: f.id }, data: { citizenSeenAt: new Date() } });
    return this.dto(f);
  }

  @Post('feedbacks')
  @Feature('feedback')
  @UseGuards(ProfileCompleteGuard)
  @Throttle({ default: { limit: 5, ttl: 600_000 } })
  async create(@Body() body: unknown, @Req() req: any) {
    const d = parseWith(feedbackCreateSchema, body);
    const s = await this.settings.get();
    const priv: any = s.privacy ?? {};
    if (priv.anonymousAllowed === false && d.isAnonymous) throw new BadRequestException({ code: 'ANON_NOT_ALLOWED', message: 'Đơn vị không cho phép gửi phản ánh ẩn danh' });
    if (!d.isAnonymous && !req.citizen.profileCompletedAt) throw new BadRequestException({ code: 'PROFILE_INCOMPLETE', message: 'Bạn cần điền thông tin cá nhân để gửi kèm thông tin, hoặc chọn gửi ẩn danh' });
    const cat = d.categoryId ? await this.prisma.feedbackCategory.findFirstOrThrow({ where: { id: d.categoryId, enabled: true } }) : null;
    const ups = d.uploadIds.length ? await this.prisma.upload.findMany({ where: { id: { in: d.uploadIds }, kind: 'feedback', attachments: { none: {} } } }) : [];
    if (ups.length !== d.uploadIds.length) throw new NotFoundException({ code: 'UPLOAD_INVALID', message: 'Một số ảnh đính kèm không hợp lệ, vui lòng chọn lại' });
    const hamletId = d.hamletId ?? req.citizen.hamletId ?? null;
    if (hamletId) await this.prisma.hamlet.findFirstOrThrow({ where: { id: hamletId } });
    const now = new Date();
    // Mã phản ánh có thể trùng (2 byte ngẫu nhiên/ngày) → thử lại vài lần.
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = `PA-${now.toISOString().slice(0, 10).replace(/-/g, '')}-${randomBytes(3).toString('hex').toUpperCase()}`;
      try {
        const f = await this.prisma.feedback.create({
          data: {
            code, citizenId: req.citizen.id, hamletId, title: plain(d.title), categoryId: cat?.id ?? null, content: plain(d.content),
            location: plain(d.location), lat: d.lat ?? null, lng: d.lng ?? null, isAnonymous: d.isAnonymous,
            // Ẩn danh: admin không thấy danh tính, nhưng citizenId (→ zaloId) vẫn được lưu để truy vết khi cần.
            contactName: d.isAnonymous ? '' : req.citizen.fullName, contactPhone: '',
            dueAt: addDays(now, cat?.slaDays ?? 5),
            attachments: { create: ups.map((u) => ({ uploadId: u.id })) },
            events: { create: [{ type: 'created', note: 'Người dân gửi phản ánh qua Mini App', byName: d.isAnonymous ? 'Ẩn danh' : (d.contactName || 'Người dân') }] },
          },
        });
        return { id: f.id, code: f.code };
      } catch (e: any) { if (e?.code !== 'P2002') throw e; }
    }
    throw new BadRequestException({ code: 'RETRY', message: 'Không tạo được mã phản ánh, vui lòng thử lại' });
  }

  @Post('feedbacks/:id/rate')
  @Feature('feedback.rating')
  async rate(@Param('id') id: string, @Body() body: unknown, @Req() req: any) {
    const { stars } = parseWith(feedbackRateSchema, body);
    const f = await this.prisma.feedback.findFirst({ where: { id: toId(id), citizenId: req.citizen.id } });
    if (!f) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Không tìm thấy phản ánh' });
    if (f.status !== 'REPLIED' && f.status !== 'CLOSED') throw new BadRequestException({ code: 'NOT_DONE', message: 'Chỉ đánh giá được sau khi phản ánh đã hoàn thành' });
    if (f.rating) throw new BadRequestException({ code: 'ALREADY_RATED', message: 'Bạn đã đánh giá phản ánh này' });
    await this.prisma.feedback.update({ where: { id: f.id }, data: { rating: stars, ratedAt: new Date() } });
    await this.prisma.rating.create({ data: { citizenId: req.citizen.id, stars, field: '', comment: `Đánh giá phản ánh ${f.code}` } });
    return { ok: true };
  }

  // ---------------- Lịch hẹn ----------------
  @Post('appointments')
  @Feature('reception.appointments')
  @Throttle({ default: { limit: 10, ttl: 600_000 } })
  async appointment(@Body() body: unknown, @Req() req: any) {
    const d = parseWith(appointmentCreateSchema, body);
    const row = await this.prisma.appointment.create({
      data: { citizenId: req.citizen.id, purpose: plain(d.purpose), preferredDate: new Date(`${d.preferredDate}T00:00:00.000Z`), session: d.session, name: plain(d.name), phone: d.phone, hamletId: req.citizen.hamletId, scheduleId: d.scheduleId ?? null },
    });
    return { id: row.id, status: row.status };
  }
  @Get('appointments')
  @Feature('reception.appointments')
  async myAppointments(@Req() req: any) {
    const rows = await this.prisma.appointment.findMany({ where: { citizenId: req.citizen.id }, orderBy: { createdAt: 'desc' }, take: 50 });
    return { items: rows.map((a) => ({ id: a.id, purpose: a.purpose, date: a.preferredDate.toISOString().slice(0, 10), session: a.session, status: a.status })) };
  }

  // ---------------- Hỏi đáp dịch vụ công ----------------
  @Post('questions')
  @Feature('procedures.qa')
  @Throttle({ default: { limit: 10, ttl: 600_000 } })
  async ask(@Body() body: unknown, @Req() req: any) {
    const d = parseWith(questionCreateSchema, body);
    const q = await this.prisma.serviceQuestion.create({ data: { citizenId: req.citizen.id, field: plain(d.field), question: plain(d.question), phone: d.phone } });
    return { id: q.id };
  }
  @Get('questions')
  @Feature('procedures.qa')
  async myQuestions(@Req() req: any) {
    const rows = await this.prisma.serviceQuestion.findMany({ where: { citizenId: req.citizen.id }, orderBy: { createdAt: 'desc' }, take: 50 });
    return { items: rows.map((q) => ({ id: q.id, field: q.field, question: q.question, status: q.status, answer: q.answer, createdAt: q.createdAt })) };
  }

  // ---------------- Đánh giá chung ----------------
  @Post('ratings')
  @Feature('ratings')
  @Throttle({ default: { limit: 10, ttl: 600_000 } })
  async rating(@Body() body: unknown, @Req() req: any) {
    const d = parseWith(ratingCreateSchema, body);
    await this.prisma.rating.create({ data: { citizenId: req.citizen.id, stars: d.stars, field: plain(d.field), comment: plain(d.comment) } });
    return { ok: true };
  }

  // ---------------- Cam kết ----------------
  @Post('pledges/:id/sign')
  @Feature('pledges')
  @Throttle({ default: { limit: 10, ttl: 600_000 } })
  async sign(@Param('id') id: string, @Body() body: unknown, @Req() req: any) {
    const d = parseWith(pledgeSignSchema, body);
    if (!req.citizen.profileCompletedAt) throw new BadRequestException({ code: 'PROFILE_INCOMPLETE', message: 'Bạn cần điền thông tin cá nhân trước khi ký cam kết' });
    const t = await this.prisma.pledgeTemplate.findFirst({ where: { id: toId(id), enabled: true } });
    if (!t) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Không tìm thấy mẫu cam kết' });
    const signatureFile = d.signature ? await this.uploads.saveDataUrl(d.signature, 'pledge') : '';
    await this.prisma.pledgeSignature.create({ data: { templateId: t.id, citizenId: req.citizen.id, name: req.citizen.fullName, address: req.citizen.address, phone: '', signatureFile } });
    return { ok: true };
  }

  // ---------------- Thông báo ----------------
  @Get('notices')
  @Feature('broadcast')
  async notices(@Req() req: any) {
    await publishDueBroadcasts(this.prisma);
    const c = req.citizen;
    const rows = await this.prisma.broadcast.findMany({
      where: { status: 'SENT', OR: [{ targetHamletId: null }, ...(c.hamletId ? [{ targetHamletId: c.hamletId }] : [])] },
      orderBy: { sentAt: 'desc' }, take: 50, include: { reads: { where: { citizenId: c.id }, select: { id: true } } },
    });
    return { items: rows.map((b) => ({ id: b.id, title: b.title, content: b.content, sentAt: b.sentAt, scope: b.targetHamletId ? 'Tổ dân phố' : 'Toàn xã', read: b.reads.length > 0 })) };
  }
  @Post('notices/:id/read')
  @Feature('broadcast')
  async readNotice(@Param('id') id: string, @Req() req: any) {
    await this.prisma.broadcastRead.upsert({ where: { broadcastId_citizenId: { broadcastId: toId(id), citizenId: req.citizen.id } }, update: {}, create: { broadcastId: toId(id), citizenId: req.citizen.id } });
    return { ok: true };
  }

  private dto = (f: any): FeedbackDto => ({
    id: f.id, code: f.code, title: f.title || (f.content.length > 70 ? `${f.content.slice(0, 70)}…` : f.content), category: f.category?.name ?? null, content: f.content, location: f.location, status: f.status,
    step: CITIZEN_STEP[f.status as keyof typeof CITIZEN_STEP] ?? 0, field: f.category ? { name: f.category.name, color: f.category.color } : null, priority: f.priority, rating: f.rating,
    replyContent: f.status === 'REPLIED' || f.status === 'CLOSED' ? f.replyContent : '', repliedAt: f.repliedAt, createdAt: f.createdAt,
    attachments: (f.attachments ?? []).map((a: any) => `/uploads/${a.upload.fileName}`),
  });
}
