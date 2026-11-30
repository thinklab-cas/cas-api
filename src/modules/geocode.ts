import { Body, Controller, Inject, Injectable, Logger, Post, UseGuards } from '@nestjs/common';
import { createHash } from 'crypto';
import { z } from 'zod';
import { AppConfig } from '../common/config';
import { AdminGuard, Roles } from '../common/guards';
import { PrismaService } from '../common/prisma.service';
import { ZodPipe } from '../common/zod';

export interface GeoResult { lat: number; lng: number; displayName: string }
/** Giao diện nhà cung cấp geocode — có thể thay bằng Goong/Google sau này. */
export interface GeocoderProvider { geocode(query: string): Promise<GeoResult | null> }
export const GEOCODER = 'GEOCODER_PROVIDER';

@Injectable()
export class NominatimProvider implements GeocoderProvider {
  private log = new Logger('Geocoder');
  private last = 0;
  constructor(private cfg: AppConfig) {}
  async geocode(query: string): Promise<GeoResult | null> {
    // Chính sách Nominatim: tối đa 1 yêu cầu/giây, có User-Agent định danh.
    const wait = this.last + 1100 - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    this.last = Date.now();
    const u = new URL('/search', this.cfg.geocoderBaseUrl);
    u.search = new URLSearchParams({ q: query, format: 'jsonv2', limit: '1', countrycodes: this.cfg.geocoderCountry, 'accept-language': 'vi' }).toString();
    try {
      const r = await fetch(u, { headers: { 'User-Agent': this.cfg.geocoderUserAgent }, signal: AbortSignal.timeout(8000) });
      if (!r.ok) return null;
      const j: any[] = await r.json();
      if (!j[0]) return null;
      return { lat: Number(j[0].lat), lng: Number(j[0].lon), displayName: String(j[0].display_name ?? '') };
    } catch (e) {
      this.log.warn(`Geocode lỗi: ${(e as Error).message}`);
      return null;
    }
  }
}
@Injectable()
export class NoneProvider implements GeocoderProvider {
  async geocode() { return null; }
}

@Injectable()
export class GeocodeService {
  constructor(private prisma: PrismaService, @Inject(GEOCODER) private provider: GeocoderProvider) {}
  async lookup(query: string): Promise<(GeoResult & { cached: boolean }) | null> {
    const q = query.trim().replace(/\s+/g, ' ');
    if (!q) return null;
    const key = createHash('sha1').update(q.toLowerCase()).digest('hex');
    const hit = await this.prisma.geocodeCache.findUnique({ where: { key } });
    if (hit) return hit.lat == null || hit.lng == null ? null : { lat: hit.lat, lng: hit.lng, displayName: hit.displayName, cached: true };
    const r = await this.provider.geocode(q);
    await this.prisma.geocodeCache.upsert({
      where: { key },
      create: { key, query: q, lat: r?.lat ?? null, lng: r?.lng ?? null, displayName: r?.displayName ?? '' },
      update: {},
    });
    return r ? { ...r, cached: false } : null;
  }
}

@Controller('admin/geocode')
@UseGuards(AdminGuard)
@Roles('SUPER_ADMIN', 'ADMIN')
export class GeocodeController {
  constructor(private svc: GeocodeService) {}
  @Post()
  async geocode(@Body(new ZodPipe(z.object({ query: z.string().trim().min(3).max(300) }))) b: { query: string }) {
    const r = await this.svc.lookup(b.query);
    return r ? { found: true, ...r } : { found: false, message: 'Chưa tìm thấy vị trí. Hãy thử ghi địa chỉ đầy đủ hơn hoặc kéo ghim trên bản đồ.' };
  }
}
