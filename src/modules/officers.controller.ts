import { BadRequestException, Body, Controller, Delete, Get, Injectable, Param, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ADMIN_PERMISSIONS, officerSchema } from '@cas/shared';
import { AdminGuard, Roles } from '../common/guards';
import { PrismaService } from '../common/prisma.service';
import { pageParams, parseWith, toId } from '../common/zod';
import { GeocodeService } from './geocode';

const include = { hamlets: { select: { id: true, name: true } } };

@Injectable()
export class OfficersService {
  constructor(private prisma: PrismaService, private geo: GeocodeService) {}
  /**
   * Quy tắc vị trí (admin phải XÁC NHẬN thì mới ghi nhận):
   * - Địa chỉ hoặc tọa độ thay đổi (hoặc tạo mới có địa chỉ) → bắt buộc có tọa độ và `locationConfirmed = true`.
   * - Trạng thái: OK nếu ghim đúng bằng kết quả dò địa chỉ (xác minh qua cache geocode), ngược lại MANUAL (đã chỉnh tay).
   * - Không tự dò địa chỉ khi lưu: việc dò & xem trước trên bản đồ do admin thực hiện (POST /admin/geocode).
   */
  async coords(d: any, confirmed: boolean | undefined, hint: string | undefined, existing?: { lat: number | null; lng: number | null; address: string; geocodeStatus: string }) {
    const hasXY = d.lat != null && d.lng != null;
    const addrChanged = existing ? existing.address !== d.address : !!d.address;
    const xyChanged = hasXY && (!existing || existing.lat !== d.lat || existing.lng !== d.lng);
    if ((d.address && addrChanged) || xyChanged) {
      if (!hasXY) throw new BadRequestException({ code: 'LOCATION_REQUIRED', message: 'Hãy nhập địa chỉ, để hệ thống định vị trên bản đồ rồi xác nhận vị trí trước khi lưu' });
      if (confirmed !== true) throw new BadRequestException({ code: 'LOCATION_NOT_CONFIRMED', message: 'Vị trí trên bản đồ chưa được xác nhận. Hãy kiểm tra ghim rồi bấm “Xác nhận vị trí”' });
    }
    if (!hasXY) return { lat: existing?.lat ?? null, lng: existing?.lng ?? null, geocodeStatus: (existing?.geocodeStatus ?? 'PENDING') as string };
    if (!xyChanged) return { lat: d.lat, lng: d.lng, geocodeStatus: existing!.geocodeStatus };
    let status = 'MANUAL';
    if (hint === 'OK' && d.address) {
      const r = await this.geo.lookup(d.address).catch(() => null);
      if (r && Math.abs(r.lat - d.lat) < 1e-5 && Math.abs(r.lng - d.lng) < 1e-5) status = 'OK';
    }
    return { lat: d.lat, lng: d.lng, geocodeStatus: status };
  }
  async save(id: number | null, body: unknown) {
    const { hamletIds, lat, lng, geocodeStatus: hint, locationConfirmed, ...rest } = parseWith(officerSchema, body);
    const existing = id ? await this.prisma.officer.findUniqueOrThrow({ where: { id } }) : undefined;
    const c = await this.coords({ ...rest, lat, lng }, locationConfirmed, hint, existing as any);
    const data: any = { ...rest, ...c };
    if (id) return this.prisma.officer.update({ where: { id }, data: { ...data, hamlets: { set: hamletIds.map((i) => ({ id: i })) } }, include });
    return this.prisma.officer.create({ data: { ...data, hamlets: { connect: hamletIds.map((i) => ({ id: i })) } }, include });
  }
}

@Controller('admin/officers')
@UseGuards(AdminGuard)
@Roles(...ADMIN_PERMISSIONS.settings)
export class OfficersController {
  constructor(private prisma: PrismaService, private svc: OfficersService) {}
  @Get()
  async list(@Query() q: any) {
    const where: any = q.q ? { OR: [{ fullName: { contains: String(q.q), mode: 'insensitive' } }, { areaNote: { contains: String(q.q), mode: 'insensitive' } }] } : {};
    const { page, pageSize, skip, take } = pageParams(q);
    const [items, total] = await Promise.all([
      this.prisma.officer.findMany({ where, include, orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }], skip, take }),
      this.prisma.officer.count({ where }),
    ]);
    return { items, total, page, pageSize };
  }
  @Get(':id') one(@Param('id') id: string) { return this.prisma.officer.findUniqueOrThrow({ where: { id: toId(id) }, include }); }
  @Post() create(@Body() b: unknown) { return this.svc.save(null, b); }
  @Put(':id') update(@Param('id') id: string, @Body() b: unknown) { return this.svc.save(toId(id), b); }
  @Delete(':id') async remove(@Param('id') id: string) { await this.prisma.officer.delete({ where: { id: toId(id) } }); return { ok: true }; }
}
