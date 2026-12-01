import { Body, Controller, Get, Inject, Injectable, Logger, Post, Query, UseGuards } from '@nestjs/common';
import { createHash } from 'crypto';
import { z } from 'zod';
import { AppConfig } from '../common/config';
import { AdminGuard, Roles } from '../common/guards';
import { PrismaService } from '../common/prisma.service';
import { ZodPipe } from '../common/zod';

export interface GeoResult { lat: number; lng: number; displayName: string; /** house = đúng số nhà · street = chỉ tới tên đường · area = khu vực */ precision?: 'house' | 'street' | 'area' }
export interface GeoBias { lat: number; lng: number }
/** Giao diện nhà cung cấp geocode — có thể thay bằng Goong/Google sau này. */
export interface GeocoderProvider {
  geocode(query: string, bias?: GeoBias): Promise<GeoResult | null>;
  /** Gợi ý địa chỉ khi đang gõ (typeahead). Nhà cung cấp không hỗ trợ thì bỏ qua. */
  suggest?(query: string, limit: number, bias?: GeoBias): Promise<GeoResult[]>;
}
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

/** Chuẩn hóa địa chỉ nhập tay: bỏ "số " trước số nhà, dấu phẩy thừa, khoảng trắng thừa. */
export const cleanAddress = (q: string) => q.replace(/\s+/g, ' ').replace(/\s*,\s*/g, ', ').replace(/(^|,\s*)số\s+(?=\d)/gi, '$1').replace(/,\s*,/g, ',').trim();

/**
 * Photon (komoot) — dữ liệu OpenStreetMap, có gợi ý khi gõ. Dùng máy chủ công cộng cho dev/quy mô nhỏ;
 * chạy thật nên tự dựng Photon hoặc đổi sang Goong/Google qua GeocoderProvider.
 */
@Injectable()
export class PhotonProvider implements GeocoderProvider {
  private log = new Logger('Geocoder');
  constructor(private cfg: AppConfig) {}
  async suggest(query: string, limit: number, bias?: GeoBias): Promise<GeoResult[]> {
    const q = cleanAddress(query);
    if (q.length < 2) return [];
    const u = new URL('/api/', this.cfg.photonUrl);
    const sp = new URLSearchParams({ q, limit: String(Math.min(limit * 3, 15)), lang: 'default' });
    if (bias) { sp.set('lat', String(bias.lat)); sp.set('lon', String(bias.lng)); sp.set('location_bias_scale', '0.6'); }
    u.search = sp.toString();
    try {
      const r = await fetch(u, { headers: { 'User-Agent': this.cfg.geocoderUserAgent }, signal: AbortSignal.timeout(8000) });
      if (!r.ok) { this.log.warn(`Photon HTTP ${r.status}`); return []; }
      const j: any = await r.json();
      const want = this.cfg.geocoderCountry.toUpperCase();
      const out: GeoResult[] = [];
      for (const f of j.features ?? []) {
        const p = f.properties ?? {};
        if (want && p.countrycode && String(p.countrycode).toUpperCase() !== want) continue;
        const [lng, lat] = f.geometry?.coordinates ?? [];
        if (typeof lat !== 'number' || typeof lng !== 'number') continue;
        const street = p.street ?? (p.osm_key === 'highway' ? p.name : undefined);
        const head = [p.housenumber && (p.name && p.name !== street ? `${p.name}, ${p.housenumber}` : p.housenumber), p.housenumber ? street : p.name].filter(Boolean).join(' ');
        const label = [head || p.name, p.locality, p.district, p.city, p.state].filter((x, i, a) => x && a.indexOf(x) === i).join(', ');
        out.push({ lat, lng, displayName: label, precision: p.housenumber ? 'house' : p.osm_key === 'highway' ? 'street' : p.osm_key === 'place' || p.osm_key === 'boundary' ? 'area' : 'house' });
        if (out.length >= limit) break;
      }
      return out;
    } catch (e) {
      this.log.warn(`Photon lỗi: ${(e as Error).message}`);
      return [];
    }
  }
  async geocode(query: string, bias?: GeoBias) { return (await this.suggest(query, 1, bias))[0] ?? null; }
}

@Injectable()
export class NoneProvider implements GeocoderProvider {
  async geocode() { return null; }
}

@Injectable()
export class GeocodeService {
  constructor(private prisma: PrismaService, @Inject(GEOCODER) private provider: GeocoderProvider) {}
  private memo = new Map<string, { at: number; items: GeoResult[] }>();
  /** Gợi ý địa chỉ khi gõ; nhớ tạm 10 phút để giảm gọi nhà cung cấp bên ngoài. */
  async suggest(query: string, bias?: GeoBias): Promise<GeoResult[]> {
    if (!this.provider.suggest) return [];
    const q = query.trim().replace(/\s+/g, ' ');
    if (q.length < 3) return [];
    const key = `${q.toLowerCase()}|${bias ? `${bias.lat.toFixed(1)},${bias.lng.toFixed(1)}` : ''}`;
    const hit = this.memo.get(key);
    if (hit && Date.now() - hit.at < 600_000) return hit.items;
    const items = await this.provider.suggest(q, 6, bias);
    if (items.length) { if (this.memo.size > 500) this.memo.clear(); this.memo.set(key, { at: Date.now(), items }); }
    return items;
  }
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
  /** Gợi ý địa chỉ như ô tìm kiếm Google Maps. Tham số lat/lng (tùy chọn) ưu tiên kết quả gần tâm bản đồ. */
  @Get('suggest')
  async suggest(@Query('q') q = '', @Query('lat') lat?: string, @Query('lng') lng?: string) {
    const bias = lat && lng && Number.isFinite(Number(lat)) && Number.isFinite(Number(lng)) ? { lat: Number(lat), lng: Number(lng) } : undefined;
    return { items: await this.svc.suggest(String(q).slice(0, 200), bias) };
  }
  @Post()
  async geocode(@Body(new ZodPipe(z.object({ query: z.string().trim().min(3).max(300) }))) b: { query: string }) {
    const r = await this.svc.lookup(b.query);
    return r ? { found: true, ...r } : { found: false, message: 'Chưa tìm thấy vị trí. Hãy thử ghi địa chỉ đầy đủ hơn hoặc kéo ghim trên bản đồ.' };
  }
}
