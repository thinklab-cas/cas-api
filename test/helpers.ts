import { Test } from '@nestjs/testing';
import { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/common/prisma.service';
import { GEOCODER } from '../src/modules/geocode';
import { setupApp } from '../src/setup';
import { runSeed } from '../src/seed/seed-lib';

/** Geocoder giả: địa chỉ chứa "KHONGTIM" thì không tìm thấy. */
export const mockGeocoder = {
  calls: 0,
  async geocode(q: string) {
    mockGeocoder.calls++;
    return q.includes('KHONGTIM') ? null : { lat: 21.03, lng: 105.85, displayName: `mock:${q}` };
  },
  async reverse(lat: number, lng: number) {
    return lat > 80 ? null : { lat, lng, displayName: `Địa chỉ gần ${lat.toFixed(3)}, ${lng.toFixed(3)}`, precision: 'street' };
  },
  async suggest(q: string, limit: number) {
    return q.includes('KHONGTIM') ? [] : [1, 2, 3].slice(0, limit).map((i) => ({ lat: 21 + i / 100, lng: 105 + i / 100, displayName: `${q} #${i}`, precision: i === 1 ? 'street' : 'house' }));
  },
};

export async function createApp() {
  const mod = await Test.createTestingModule({ imports: [AppModule] }).overrideProvider(GEOCODER).useValue(mockGeocoder).compile();
  const app = mod.createNestApplication<NestExpressApplication>();
  setupApp(app);
  await app.init();
  const prisma = app.get(PrismaService);
  await runSeed(prisma, () => {});
  return { app, prisma, http: () => request(app.getHttpServer()) };
}

export async function adminLogin(http: () => request.SuperTest<request.Test>, username: string, password: string) {
  const r = await http().post('/api/auth/login').send({ username, password });
  return r;
}
/** Tạo tài khoản admin đã đổi mật khẩu sẵn để test theo vai trò. */
export async function makeUser(prisma: PrismaService, username: string, role: 'ADMIN' | 'EDITOR' | 'HANDLER' | 'SUPER_ADMIN', opts: { roleKey?: string; hamletId?: number } = {}) {
  const argon2 = await import('argon2');
  const rd = opts.roleKey ? await prisma.roleDef.findUnique({ where: { key: opts.roleKey } }) : null;
  await prisma.adminUser.upsert({
    where: { username }, update: { active: true, failedAttempts: 0, lockedUntil: null },
    create: { username, fullName: `Test ${role}`, role, roleDefId: rd?.id ?? null, hamletId: opts.hamletId ?? null, passwordHash: await argon2.hash('Passw0rd-Test'), mustChangePassword: false },
  });
}
export const bearer = (t: string) => ({ Authorization: `Bearer ${t}` });
