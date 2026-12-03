import { FEEDBACK_OPEN, FeedbackStatus } from '@cas/shared';

export const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86_400_000);
/** Hạn xử lý của một phản ánh: dueAt đã lưu, hoặc (dữ liệu cũ) ngày tạo + SLA của lĩnh vực. */
export const dueOf = (f: { dueAt: Date | null; createdAt: Date }, slaDays = 5): Date => f.dueAt ?? addDays(f.createdAt, slaDays);
export const isOpen = (status: string) => (FEEDBACK_OPEN as string[]).includes(status);
export const isLate = (f: { status: string; dueAt: Date | null; createdAt: Date }, slaDays = 5, now = new Date()) =>
  isOpen(f.status) && dueOf(f, slaDays).getTime() < now.getTime();
/** Che SĐT: giữ 3 số đầu và 2 số cuối. */
export const maskPhone = (p: string) => (p.length > 6 ? `${p.slice(0, 3)}${'*'.repeat(p.length - 5)}${p.slice(-2)}` : p ? '***' : '');
export const VN_TZ = 'Asia/Ho_Chi_Minh';
export const fmtVN = (d: Date) => d.toLocaleString('vi-VN', { timeZone: VN_TZ });
/** Ngày theo múi giờ Việt Nam (yyyy-mm-dd). */
export const vnDay = (d: Date) => new Date(d.getTime() + 7 * 3600_000).toISOString().slice(0, 10);
export type { FeedbackStatus };
