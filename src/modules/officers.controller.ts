import { Body, Controller, Delete, Get, Injectable, Param, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ADMIN_PERMISSIONS, officerSchema } from '@cas/shared';
import { AdminGuard, Roles } from '../common/guards';
import { PrismaService } from '../common/prisma.service';
import { pageParams, parseWith, toId } from '../common/zod';
import { GeocodeService } from './geocode';

const include = { hamlets: { select: { id: true, name: true } } };

@Injectable()
export class OfficersService {
  constructor(private prisma: PrismaService, private geo: GeocodeService) {}
  /** Quy tắc tọa độ: nếu admin gửi lat/lng khác bản lưu → MANUAL; chưa có tọa độ mà có địa chỉ → tự geocode. */
  async coords(d: any, existing?: { lat: number | null; lng: number | null; address: string; geocodeStatus: string }) {
    const hasXY = d.lat != null && d.lng != null;
    if (hasXY) {
      const changed = !existing || existing.lat !== d.lat || existing.lng !== d.lng;
      return { lat: d.lat, lng: d.lng, geocodeStatus: changed ? 'MANUAL' : existing!.geocodeStatus };
    }
    if (d.address && (!existing || existing.address !== d.address || existing.lat == null)) {
      const r = await this.geo.lookup(d.address).catch(() => null);
      return r ? { lat: r.lat, lng: r.lng, geocodeStatus: 'OK' } : { lat: null, lng: null, geocodeStatus: 'FAILED' };
    }
    return { lat: existing?.lat ?? null, lng: existing?.lng ?? null, geocodeStatus: existing?.geocodeStatus ?? 'PENDING' };
  }
  async save(id: number | null, body: unknown) {
    const { hamletIds, lat, lng, geocodeStatus: _g, ...rest } = parseWith(officerSchema, body);
    const existing = id ? await this.prisma.officer.findUniqueOrThrow({ where: { id } }) : undefined;
    const c = await this.coords({ ...rest, lat, lng }, existing as any);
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
