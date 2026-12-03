import {
  BadRequestException, Controller, Injectable, Post, UploadedFile, UseGuards, UseInterceptors, Req,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { UPLOAD_RULES } from '@cas/shared';
import { randomBytes } from 'crypto';
import { promises as fs } from 'fs';
import * as path from 'path';
import sharp from 'sharp';
import { AppConfig } from '../common/config';
import { AdminGuard, CitizenGuard, ProfileCompleteGuard } from '../common/guards';
import { Feature } from '../common/features.service';
import { PrismaService } from '../common/prisma.service';

/** Giao diện lưu trữ: mặc định đĩa cục bộ; có thể thay bằng S3. */
export interface StorageDriver { put(name: string, data: Buffer): Promise<void> }
@Injectable()
export class LocalStorage implements StorageDriver {
  constructor(private cfg: AppConfig) {}
  async put(name: string, data: Buffer) {
    await fs.mkdir(this.cfg.uploadDir, { recursive: true });
    await fs.writeFile(path.join(this.cfg.uploadDir, name), data, { mode: 0o644 });
  }
}

/** Nhận diện định dạng thật bằng nội dung (magic bytes), không tin đuôi tệp hay Content-Type. */
export function sniffImage(b: Buffer): 'jpeg' | 'png' | 'webp' | null {
  if (b.length > 12 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpeg';
  if (b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (b.length > 12 && b.subarray(0, 4).toString('ascii') === 'RIFF' && b.subarray(8, 12).toString('ascii') === 'WEBP') return 'webp';
  return null;
}

@Injectable()
export class UploadsService {
  constructor(private prisma: PrismaService, private storage: LocalStorage) {}
  /** Ảnh chữ ký (data URL PNG) → tệp trong /uploads, qua cùng quy trình kiểm tra/tái mã hóa. */
  async saveDataUrl(dataUrl: string, kind: string): Promise<string> {
    const m = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!m) throw new BadRequestException({ code: 'BAD_FILE_TYPE', message: 'Chữ ký không hợp lệ' });
    const buffer = Buffer.from(m[1], 'base64');
    const r = await this.saveImage({ buffer, size: buffer.length } as Express.Multer.File, null, kind);
    return r.url;
  }
  async saveImage(file: Express.Multer.File | undefined, createdById: number | null, kind: string) {
    if (!file?.buffer?.length) throw new BadRequestException({ code: 'NO_FILE', message: 'Chưa chọn tệp ảnh' });
    if (file.size > UPLOAD_RULES.maxBytes) throw new BadRequestException({ code: 'FILE_TOO_LARGE', message: 'Ảnh quá lớn, tối đa 5MB' });
    const type = sniffImage(file.buffer);
    if (!type) throw new BadRequestException({ code: 'BAD_FILE_TYPE', message: 'Chỉ chấp nhận ảnh JPG, PNG hoặc WebP' });
    let out: Buffer;
    try {
      // Tái mã hóa bằng sharp: xóa toàn bộ metadata (EXIF, GPS), xoay đúng chiều, giới hạn kích thước.
      let img = sharp(file.buffer, { limitInputPixels: 50_000_000 }).rotate().resize({ width: 2000, height: 2000, fit: 'inside', withoutEnlargement: true });
      img = type === 'jpeg' ? img.jpeg({ quality: 82, mozjpeg: true }) : type === 'png' ? img.png({ compressionLevel: 9 }) : img.webp({ quality: 82 });
      out = await img.toBuffer();
    } catch {
      throw new BadRequestException({ code: 'BAD_FILE_TYPE', message: 'Tệp ảnh bị lỗi hoặc không đọc được' });
    }
    const ext = type === 'jpeg' ? 'jpg' : type;
    const fileName = `${randomBytes(16).toString('hex')}.${ext}`;
    await this.storage.put(fileName, out);
    const row = await this.prisma.upload.create({ data: { fileName, mime: `image/${type}`, size: out.length, kind, createdById } });
    return { id: row.id, url: `/uploads/${fileName}`, size: out.length };
  }
}

const interceptor = () => FileInterceptor('file', { limits: { fileSize: UPLOAD_RULES.maxBytes, files: 1 } });

@Controller('admin/uploads')
@UseGuards(AdminGuard)
export class AdminUploadsController {
  constructor(private svc: UploadsService) {}
  @Post()
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @UseInterceptors(interceptor())
  upload(@UploadedFile() file: Express.Multer.File, @Req() req: any) {
    return this.svc.saveImage(file, req.user.id, 'admin');
  }
}

@Controller('me/uploads')
@UseGuards(CitizenGuard, ProfileCompleteGuard)
export class CitizenUploadsController {
  constructor(private svc: UploadsService) {}
  @Post()
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @UseInterceptors(interceptor())
  upload(@UploadedFile() file: Express.Multer.File) {
    return this.svc.saveImage(file, null, 'feedback');
  }
}
