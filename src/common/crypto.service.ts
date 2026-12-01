import { Injectable } from '@nestjs/common';
import { createCipheriv, createDecipheriv, randomBytes } from 'crypto';
import { AppConfig } from './config';

/** Mã hóa AES-256-GCM cho dữ liệu nhạy cảm (số CCCD). Định dạng: base64(iv|tag|ciphertext). */
@Injectable()
export class CryptoService {
  constructor(private cfg: AppConfig) {}
  encrypt(plain: string): string {
    const iv = randomBytes(12);
    const c = createCipheriv('aes-256-gcm', this.cfg.encryptionKey, iv);
    const enc = Buffer.concat([c.update(plain, 'utf8'), c.final()]);
    return Buffer.concat([iv, c.getAuthTag(), enc]).toString('base64');
  }
  decrypt(b64: string): string {
    if (!b64) return '';
    const buf = Buffer.from(b64, 'base64');
    const d = createDecipheriv('aes-256-gcm', this.cfg.encryptionKey, buf.subarray(0, 12));
    d.setAuthTag(buf.subarray(12, 28));
    return Buffer.concat([d.update(buf.subarray(28)), d.final()]).toString('utf8');
  }
}
