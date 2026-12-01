import { createHash, randomBytes } from 'crypto';
import { Injectable } from '@nestjs/common';
import * as path from 'path';

@Injectable()
export class AppConfig {
  readonly nodeEnv = process.env.NODE_ENV ?? 'development';
  readonly isProd = this.nodeEnv === 'production';
  readonly isTest = this.nodeEnv === 'test';
  readonly port = Number(process.env.PORT ?? 3000);
  readonly jwtAccessSecret = this.secret('JWT_ACCESS_SECRET');
  readonly jwtRefreshSecret = this.secret('JWT_REFRESH_SECRET');
  readonly jwtAccessTtl = process.env.JWT_ACCESS_TTL ?? '15m';
  readonly jwtRefreshTtl = process.env.JWT_REFRESH_TTL ?? '7d';
  readonly citizenTtl = process.env.CITIZEN_JWT_TTL ?? '30d';
  readonly corsOrigins = (
    process.env.CORS_ORIGINS ?? 'http://localhost:5173,http://localhost:5174,https://h5.zdn.vn,zbrowser://h5.zdn.vn'
  )
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  readonly uploadDir = path.resolve(process.env.UPLOAD_DIR ?? './uploads');
  readonly assetsDir = path.resolve(process.env.ASSETS_DIR ?? './assets');
  readonly zaloMock = process.env.ZALO_MOCK === 'true';
  readonly zaloGraphUrl = process.env.ZALO_GRAPH_URL ?? 'https://graph.zalo.me/v2.0/me';
  readonly geocoderProvider = process.env.GEOCODER_PROVIDER ?? 'photon';
  readonly geocoderUserAgent = process.env.GEOCODER_USER_AGENT ?? 'CongAnSo/1.0 (+quan-tri@example.invalid)';
  readonly geocoderBaseUrl = process.env.GEOCODER_BASE_URL ?? 'https://nominatim.openstreetmap.org';
  readonly photonUrl = process.env.GEOCODER_PHOTON_URL ?? 'https://photon.komoot.io';
  readonly geocoderCountry = process.env.GEOCODER_COUNTRY ?? 'vn';
  readonly encryptionKey: Buffer = this.deriveKey();

  constructor() {
    if (this.isProd && this.zaloMock) {
      throw new Error('ZALO_MOCK=true không được phép khi NODE_ENV=production');
    }
  }

  private secret(name: string): string {
    const v = process.env[name];
    if (v && v.length >= 16) return v;
    if (this.isProd) throw new Error(`Thiếu biến môi trường ${name} (tối thiểu 16 ký tự)`);
    return `dev-only-${name}-${createHash('sha1').update(name).digest('hex')}`;
  }

  private deriveKey(): Buffer {
    const raw = process.env.DATA_ENCRYPTION_KEY;
    if (raw) {
      const buf = Buffer.from(raw, 'base64');
      if (buf.length !== 32) throw new Error('DATA_ENCRYPTION_KEY phải là 32 byte mã hóa base64');
      return buf;
    }
    if (this.isProd) throw new Error('Thiếu DATA_ENCRYPTION_KEY (openssl rand -base64 32)');
    return createHash('sha256').update('dev-only-encryption-key').digest();
  }
}

export const randomToken = (n = 24) => randomBytes(n).toString('hex');
