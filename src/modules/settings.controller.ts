import { Body, Controller, Get, Injectable, Post, Put, UseGuards } from '@nestjs/common';
import { siteSettingSchema, unitDisplayName, UNIT_DEFAULTS, UNIT_TYPE_LABEL, type SettingPublic, type UnitType } from '@cas/shared';
import { AdminGuard, Can } from '../common/guards';
import { PrismaService } from '../common/prisma.service';
import { ZodPipe } from '../common/zod';

@Injectable()
export class SettingsService {
  constructor(private prisma: PrismaService) {}
  async get() {
    return this.prisma.siteSetting.upsert({
      where: { id: 1 }, update: {},
      create: { id: 1, unitType: UNIT_DEFAULTS.unitType, placeName: UNIT_DEFAULTS.placeName, address: UNIT_DEFAULTS.address, hotline: UNIT_DEFAULTS.hotline, slogan: UNIT_DEFAULTS.slogan },
    });
  }
  async publicView(): Promise<SettingPublic> {
    const s = await this.get();
    return {
      unitName: unitDisplayName(s.unitType as UnitType, s.placeName), unitType: s.unitType as UnitType, placeName: s.placeName, address: s.address,
      hotline: s.hotline, slogan: s.slogan, primaryColor: s.primaryColor, logoUrl: s.logoUrl, workingHours: s.workingHours,
      addressIntro: s.addressIntro, directionsUrl: s.directionsUrl || `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(s.address)}`,
      facebookUrl: s.facebookUrl, zaloOaUrl: s.zaloOaUrl, mapCenterLat: s.mapCenterLat, mapCenterLng: s.mapCenterLng, mapZoom: s.mapZoom,
      hamletLabel: 'Tổ dân phố',
      dvcUrl: s.dvcUrl, dvcLookupUrl: s.dvcLookupUrl,
      facts: { population: '', area: '', areaCount: '', policePoints: '', intro: '', ...((s.facts as any) ?? {}) },
      privacy: { anonymousAllowed: ((s.privacy as any) ?? {}).anonymousAllowed !== false },
    };
  }
}

@Controller('admin/settings')
@UseGuards(AdminGuard)
@Can('settings', 'view')
export class SettingsController {
  constructor(private svc: SettingsService, private prisma: PrismaService) {}
  @Get() async get() { return { ...(await this.svc.get()), unitTypeLabel: UNIT_TYPE_LABEL }; }
  @Put()
  @Can('settings', 'edit')
  async update(@Body(new ZodPipe(siteSettingSchema)) b: any) {
    await this.svc.get();
    // Admin lưu cấu hình = xác nhận thông tin đơn vị đã được rà soát.
    return this.prisma.siteSetting.update({ where: { id: 1 }, data: { ...b, confirmedAt: new Date() } });
  }
  @Post('reset-confirm')
  @Can('settings', 'edit')
  async reset() { return this.prisma.siteSetting.update({ where: { id: 1 }, data: { confirmedAt: null } }); }
}
