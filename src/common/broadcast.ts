import { PrismaService } from './prisma.service';

/** Thông báo hẹn giờ đã đến hạn → chuyển sang "Đã gửi" và chốt số người nhận (không cần job nền). */
export async function publishDueBroadcasts(prisma: PrismaService) {
  const due = await prisma.broadcast.findMany({ where: { status: 'SCHEDULED', scheduledAt: { lte: new Date() } } });
  for (const b of due) {
    const recipientCount = await prisma.citizen.count({ where: b.targetHamletId ? { hamletId: b.targetHamletId } : {} });
    await prisma.broadcast.update({ where: { id: b.id }, data: { status: 'SENT', sentAt: new Date(), recipientCount } });
  }
}
