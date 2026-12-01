import { BadRequestException, PipeTransform } from '@nestjs/common';
import { ZodTypeAny, z } from 'zod';

export function parseWith<S extends ZodTypeAny>(schema: S, data: unknown): z.infer<S> {
  const r = schema.safeParse(data);
  if (r.success) return r.data;
  const errors: Record<string, string> = {};
  for (const i of r.error.issues) errors[i.path.join('.') || '_'] ??= i.message;
  throw new BadRequestException({ code: 'VALIDATION', message: 'Dữ liệu chưa hợp lệ, vui lòng kiểm tra lại', errors });
}

export class ZodPipe<S extends ZodTypeAny> implements PipeTransform {
  constructor(private schema: S) {}
  transform(value: unknown) {
    return parseWith(this.schema, value);
  }
}

export const toId = (v: string) => {
  const n = Number(v);
  if (!Number.isInteger(n) || n <= 0) throw new BadRequestException({ code: 'VALIDATION', message: 'Mã không hợp lệ' });
  return n;
};
export const pageParams = (q: any, def = 20) => {
  const page = Math.max(1, Number(q.page) || 1);
  const pageSize = Math.min(200, Math.max(1, Number(q.pageSize) || def));
  return { page, pageSize, skip: (page - 1) * pageSize, take: pageSize };
};
