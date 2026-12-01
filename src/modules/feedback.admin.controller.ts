import { BadRequestException, Controller, Get, Injectable, Param, Patch, Body, Query, Req, Res, UseGuards } from '@nestjs/common';
import { ADMIN_PERMISSIONS, FEEDBACK_STATUS_LABEL, FEEDBACK_TRANSITIONS, FeedbackStatus, feedbackUpdateSchema, maskNationalId } from '@cas/shared';
import * as ExcelJS from 'exceljs';
import { AdminGuard, Roles } from '../common/guards';
import { CryptoService } from '../common/crypto.service';
import { PrismaService } from '../common/prisma.service';
import { plain } from '../common/sanitize';
import { pageParams, parseWith, toId } from '../common/zod';

@Injectable()
export class FeedbackQuery {
  where(q: any) {
    const w: any = {};
    if (q.status) w.status = q.status;
    if (q.hamletId) w.hamletId = Number(q.hamletId);
    if (q.categoryId) w.categoryId = Number(q.categoryId);
    if (q.from || q.to) w.createdAt = { ...(q.from ? { gte: new Date(q.from) } : {}), ...(q.to ? { lte: new Date(`${q.to}T23:59:59.999Z`) } : {}) };
    if (q.q) w.OR = [{ title: { contains: String(q.q), mode: 'insensitive' } }, { code: { contains: String(q.q), mode: 'insensitive' } }];
    return w;
  }
}

@Controller('admin/feedbacks')
@UseGuards(AdminGuard)
@Roles(...ADMIN_PERMISSIONS.feedback)
export class FeedbackAdminController {
  constructor(private prisma: PrismaService, private crypto: CryptoService, private fq: FeedbackQuery) {}
  private hamletName = async (id: number | null) => (id ? (await this.prisma.hamlet.findUnique({ where: { id } }))?.name ?? '' : '');

  @Get()
  async list(@Query() q: any) {
    const where = this.fq.where(q);
    const { page, pageSize, skip, take } = pageParams(q);
    const [rows, total] = await Promise.all([
      this.prisma.feedback.findMany({ where, skip, take, orderBy: { createdAt: 'desc' }, include: { category: true, citizen: { select: { hamlet: { select: { name: true } } } } } }),
      this.prisma.feedback.count({ where }),
    ]);
    const items = rows.map((f) => ({
      id: f.id, code: f.code, title: f.title, status: f.status, category: f.category?.name ?? '', createdAt: f.createdAt,
      hamlet: f.citizen?.hamlet?.name ?? '', isAnonymous: f.isAnonymous,
    }));
    return { items, total, page, pageSize };
  }

  @Get('export.xlsx')
  async export(@Query() q: any, @Res() res: any) {
    const rows = await this.prisma.feedback.findMany({ where: this.fq.where(q), orderBy: { createdAt: 'desc' }, take: 5000, include: { category: true, citizen: { include: { hamlet: true } } } });
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Phản ánh');
    ws.columns = [
      { header: 'Mã', key: 'code', width: 22 }, { header: 'Thời gian gửi', key: 'at', width: 20 }, { header: 'Tiêu đề', key: 'title', width: 40 },
      { header: 'Loại', key: 'cat', width: 24 }, { header: 'Địa điểm', key: 'loc', width: 30 }, { header: 'Tổ dân cư', key: 'ham', width: 20 },
      { header: 'Trạng thái', key: 'st', width: 14 }, { header: 'Người gửi', key: 'who', width: 26 }, { header: 'Điện thoại', key: 'ph', width: 16 },
    ];
    ws.getRow(1).font = { bold: true };
    for (const f of rows) {
      const open = !f.isAnonymous;
      ws.addRow({
        code: f.code, at: f.createdAt.toLocaleString('vi-VN'), title: f.title, cat: f.category?.name ?? '', loc: f.location, ham: f.citizen.hamlet?.name ?? '',
        st: FEEDBACK_STATUS_LABEL[f.status as FeedbackStatus], who: open ? f.citizen.fullName : 'Ẩn danh', ph: open ? f.citizen.phone : '',
      });
    }
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="phan-anh.xlsx"');
    await wb.xlsx.write(res);
    res.end();
  }

  @Get(':id')
  async one(@Param('id') id: string) {
    const f = await this.prisma.feedback.findUniqueOrThrow({
      where: { id: toId(id) }, include: { category: true, attachments: { include: { upload: true } }, citizen: { include: { hamlet: true } }, handledBy: { select: { fullName: true } } },
    });
    const c = f.citizen;
    const submitter = f.isAnonymous
      ? { anonymous: true, hamlet: c.hamlet?.name ?? '' }
      : { anonymous: false, fullName: c.fullName, phone: c.phone, address: c.address, hamlet: c.hamlet?.name ?? '', nationalId: c.nationalIdEnc ? this.crypto.decrypt(c.nationalIdEnc) : '' };
    return {
      id: f.id, code: f.code, title: f.title, category: f.category?.name ?? '', content: f.content, location: f.location, lat: f.lat, lng: f.lng, status: f.status,
      internalNote: f.internalNote, replyContent: f.replyContent, repliedAt: f.repliedAt, createdAt: f.createdAt, handledBy: f.handledBy?.fullName ?? '',
      attachments: f.attachments.map((a) => `/uploads/${a.upload.fileName}`), submitter, nextStatuses: FEEDBACK_TRANSITIONS[f.status as FeedbackStatus],
    };
  }

  @Patch(':id')
  async update(@Param('id') id: string, @Body() body: unknown, @Req() req: any) {
    const d = parseWith(feedbackUpdateSchema, body);
    const cur = await this.prisma.feedback.findUniqueOrThrow({ where: { id: toId(id) } });
    const data: any = { handledById: req.user.id };
    if (d.internalNote !== undefined) data.internalNote = plain(d.internalNote);
    if (d.replyContent !== undefined) data.replyContent = plain(d.replyContent);
    const next = (d.status ?? cur.status) as FeedbackStatus;
    if (d.status && d.status !== cur.status) {
      if (!FEEDBACK_TRANSITIONS[cur.status as FeedbackStatus].includes(d.status)) {
        throw new BadRequestException({ code: 'BAD_TRANSITION', message: `Không thể chuyển từ "${FEEDBACK_STATUS_LABEL[cur.status as FeedbackStatus]}" sang "${FEEDBACK_STATUS_LABEL[d.status]}"` });
      }
      data.status = d.status;
    }
    if (next === 'REPLIED') {
      const reply = (data.replyContent ?? cur.replyContent).trim();
      if (!reply) throw new BadRequestException({ code: 'REPLY_REQUIRED', message: 'Cần nhập nội dung phản hồi trước khi chuyển sang "Đã trả lời"' });
      if (data.replyContent !== undefined && data.replyContent !== cur.replyContent) { data.repliedAt = new Date(); data.citizenSeenAt = null; }
      else if (!cur.repliedAt) data.repliedAt = new Date();
    }
    return this.prisma.feedback.update({ where: { id: cur.id }, data });
  }
}

@Controller('admin/citizens')
@UseGuards(AdminGuard)
@Roles(...ADMIN_PERMISSIONS.citizens)
export class CitizensAdminController {
  constructor(private prisma: PrismaService) {}
  private where(q: any) {
    const w: any = {};
    if (q.hamletId) w.hamletId = Number(q.hamletId);
    if (q.q) w.OR = [{ fullName: { contains: String(q.q), mode: 'insensitive' } }, { phone: { contains: String(q.q) } }, { zaloName: { contains: String(q.q), mode: 'insensitive' } }];
    return w;
  }
  private view = (c: any) => ({
    id: c.id, zaloName: c.zaloName, fullName: c.fullName, phone: c.phone, nationalId: maskNationalId(c.nationalIdLast4), address: c.address,
    hamlet: c.hamlet?.name ?? '', profileCompleted: !!c.profileCompletedAt, createdAt: c.createdAt,
  });
  @Get()
  async list(@Query() q: any) {
    const { page, pageSize, skip, take } = pageParams(q);
    const [rows, total] = await Promise.all([
      this.prisma.citizen.findMany({ where: this.where(q), skip, take, orderBy: { createdAt: 'desc' }, include: { hamlet: true } }),
      this.prisma.citizen.count({ where: this.where(q) }),
    ]);
    return { items: rows.map(this.view), total, page, pageSize };
  }
  @Get('export.xlsx')
  async export(@Query() q: any, @Res() res: any) {
    const rows = await this.prisma.citizen.findMany({ where: this.where(q), orderBy: { createdAt: 'desc' }, take: 10000, include: { hamlet: true } });
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Người dân');
    ws.columns = [
      { header: 'Họ và tên', key: 'n', width: 28 }, { header: 'Điện thoại', key: 'p', width: 16 }, { header: 'CCCD (che)', key: 'i', width: 18 },
      { header: 'Tổ dân cư', key: 'h', width: 20 }, { header: 'Địa chỉ', key: 'a', width: 40 }, { header: 'Ngày đăng ký', key: 'd', width: 20 },
    ];
    ws.getRow(1).font = { bold: true };
    for (const c of rows.map(this.view)) ws.addRow({ n: c.fullName || c.zaloName, p: c.phone, i: c.nationalId, h: c.hamlet, a: c.address, d: new Date(c.createdAt).toLocaleString('vi-VN') });
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="nguoi-dan.xlsx"');
    await wb.xlsx.write(res);
    res.end();
  }
}
