-- CreateEnum
CREATE TYPE "Priority" AS ENUM ('NORMAL', 'PRIORITY', 'URGENT');

-- CreateEnum
CREATE TYPE "AppointmentStatus" AS ENUM ('PENDING', 'CONFIRMED', 'REJECTED');

-- CreateEnum
CREATE TYPE "QuestionStatus" AS ENUM ('PENDING', 'ANSWERED');

-- CreateEnum
CREATE TYPE "BroadcastStatus" AS ENUM ('DRAFT', 'SCHEDULED', 'SENT');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "FeedbackStatus" ADD VALUE 'RECEIVED';
ALTER TYPE "FeedbackStatus" ADD VALUE 'WAITING_REPLY';

-- AlterTable
ALTER TABLE "AdminService" ADD COLUMN     "agency" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "duration" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "fee" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "field" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "requirements" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "AdminUser" ADD COLUMN     "hamletId" INTEGER,
ADD COLUMN     "roleDefId" INTEGER;

-- AlterTable
ALTER TABLE "Feedback" ADD COLUMN     "coUnit" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "contactName" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "contactPhone" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "doneAt" TIMESTAMP(3),
ADD COLUMN     "dueAt" TIMESTAMP(3),
ADD COLUMN     "escalatedAt" TIMESTAMP(3),
ADD COLUMN     "leadUnit" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "priority" "Priority" NOT NULL DEFAULT 'NORMAL',
ADD COLUMN     "ratedAt" TIMESTAMP(3),
ADD COLUMN     "rating" INTEGER,
ADD COLUMN     "receivedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "FeedbackCategory" ADD COLUMN     "color" TEXT NOT NULL DEFAULT '#8a8f98',
ADD COLUMN     "isPolice" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "slaDays" INTEGER NOT NULL DEFAULT 5;

-- AlterTable
ALTER TABLE "Hamlet" ADD COLUMN     "area" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "householdCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "leaderName" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "leaderPhone" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "HomeMenuItem" ADD COLUMN     "featureKey" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "section" TEXT NOT NULL DEFAULT 'services';

-- AlterTable
ALTER TABLE "News" ADD COLUMN     "viewCount" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "ReceptionSchedule" ADD COLUMN     "agency" TEXT NOT NULL DEFAULT 'UBND';

-- AlterTable
ALTER TABLE "ReceptionSite" ADD COLUMN     "agency" TEXT NOT NULL DEFAULT 'UBND';

-- AlterTable
ALTER TABLE "SiteSetting" ADD COLUMN     "dvcLookupUrl" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "dvcUrl" TEXT NOT NULL DEFAULT 'https://dichvucong.gov.vn',
ADD COLUMN     "escalateTo" TEXT NOT NULL DEFAULT 'Báo lãnh đạo UBND phường',
ADD COLUMN     "facts" JSONB NOT NULL DEFAULT '{}',
ADD COLUMN     "privacy" JSONB NOT NULL DEFAULT '{}',
ADD COLUMN     "receiveHours" INTEGER NOT NULL DEFAULT 4;

-- CreateTable
CREATE TABLE "FeatureFlag" (
    "key" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL,
    "updatedById" INTEGER,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FeatureFlag_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "RoleDef" (
    "id" SERIAL NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "system" BOOLEAN NOT NULL DEFAULT false,
    "scope" TEXT NOT NULL DEFAULT 'ALL',
    "permissions" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RoleDef_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Department" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "enabled" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Department_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FeedbackEvent" (
    "id" SERIAL NOT NULL,
    "feedbackId" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "byName" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FeedbackEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Task" (
    "id" SERIAL NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT '',
    "description" TEXT NOT NULL DEFAULT '',
    "priority" "Priority" NOT NULL DEFAULT 'NORMAL',
    "fromDate" DATE NOT NULL,
    "toDate" DATE NOT NULL,
    "createdById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Task_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TaskTarget" (
    "id" SERIAL NOT NULL,
    "taskId" INTEGER NOT NULL,
    "hamletId" INTEGER,
    "unitName" TEXT NOT NULL DEFAULT '',
    "done" BOOLEAN NOT NULL DEFAULT false,
    "doneAt" TIMESTAMP(3),
    "note" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "TaskTarget_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Appointment" (
    "id" SERIAL NOT NULL,
    "citizenId" INTEGER,
    "purpose" TEXT NOT NULL,
    "preferredDate" DATE NOT NULL,
    "session" TEXT NOT NULL DEFAULT 'SANG',
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "hamletId" INTEGER,
    "scheduleId" INTEGER,
    "status" "AppointmentStatus" NOT NULL DEFAULT 'PENDING',
    "note" TEXT NOT NULL DEFAULT '',
    "confirmedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Appointment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ServiceQuestion" (
    "id" SERIAL NOT NULL,
    "citizenId" INTEGER,
    "field" TEXT NOT NULL DEFAULT '',
    "question" TEXT NOT NULL,
    "phone" TEXT NOT NULL DEFAULT '',
    "status" "QuestionStatus" NOT NULL DEFAULT 'PENDING',
    "answer" TEXT NOT NULL DEFAULT '',
    "answeredAt" TIMESTAMP(3),
    "isPublic" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ServiceQuestion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Rating" (
    "id" SERIAL NOT NULL,
    "citizenId" INTEGER,
    "stars" INTEGER NOT NULL,
    "field" TEXT NOT NULL DEFAULT '',
    "comment" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Rating_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PledgeTemplate" (
    "id" SERIAL NOT NULL,
    "title" TEXT NOT NULL,
    "audience" TEXT NOT NULL DEFAULT '',
    "content" TEXT NOT NULL DEFAULT '',
    "icon" TEXT NOT NULL DEFAULT 'pen',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "isPlaceholder" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "PledgeTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PledgeSignature" (
    "id" SERIAL NOT NULL,
    "templateId" INTEGER NOT NULL,
    "citizenId" INTEGER,
    "name" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "signatureFile" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PledgeSignature_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Broadcast" (
    "id" SERIAL NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "targetHamletId" INTEGER,
    "status" "BroadcastStatus" NOT NULL DEFAULT 'DRAFT',
    "scheduledAt" TIMESTAMP(3),
    "sentAt" TIMESTAMP(3),
    "recipientCount" INTEGER NOT NULL DEFAULT 0,
    "createdById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Broadcast_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BroadcastRead" (
    "id" SERIAL NOT NULL,
    "broadcastId" INTEGER NOT NULL,
    "citizenId" INTEGER NOT NULL,
    "readAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BroadcastRead_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CultureSite" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'Di tích',
    "description" TEXT NOT NULL DEFAULT '',
    "address" TEXT NOT NULL DEFAULT '',
    "hamletId" INTEGER,
    "imageUrl" TEXT NOT NULL DEFAULT '',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "isPlaceholder" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "CultureSite_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Hotline" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "icon" TEXT NOT NULL DEFAULT 'phone',
    "color" TEXT NOT NULL DEFAULT 'c1',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "isPlaceholder" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "Hotline_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LegalDoc" (
    "id" SERIAL NOT NULL,
    "title" TEXT NOT NULL,
    "summary" TEXT NOT NULL DEFAULT '',
    "url" TEXT NOT NULL DEFAULT '',
    "icon" TEXT NOT NULL DEFAULT 'file',
    "color" TEXT NOT NULL DEFAULT 'c2',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "enabled" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "LegalDoc_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "RoleDef_key_key" ON "RoleDef"("key");

-- CreateIndex
CREATE UNIQUE INDEX "Department_name_key" ON "Department"("name");

-- CreateIndex
CREATE INDEX "FeedbackEvent_feedbackId_idx" ON "FeedbackEvent"("feedbackId");

-- CreateIndex
CREATE INDEX "TaskTarget_taskId_idx" ON "TaskTarget"("taskId");

-- CreateIndex
CREATE INDEX "Appointment_status_preferredDate_idx" ON "Appointment"("status", "preferredDate");

-- CreateIndex
CREATE INDEX "Rating_createdAt_idx" ON "Rating"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "PledgeTemplate_title_key" ON "PledgeTemplate"("title");

-- CreateIndex
CREATE INDEX "PledgeSignature_templateId_idx" ON "PledgeSignature"("templateId");

-- CreateIndex
CREATE INDEX "Broadcast_status_sentAt_idx" ON "Broadcast"("status", "sentAt");

-- CreateIndex
CREATE UNIQUE INDEX "BroadcastRead_broadcastId_citizenId_key" ON "BroadcastRead"("broadcastId", "citizenId");

-- CreateIndex
CREATE INDEX "Feedback_hamletId_idx" ON "Feedback"("hamletId");

-- CreateIndex
CREATE INDEX "Feedback_dueAt_idx" ON "Feedback"("dueAt");

-- Dữ liệu cũ: gỡ tham chiếu tổ dân phố không còn tồn tại trước khi thêm khóa ngoại (an toàn dữ liệu)
UPDATE "Feedback" SET "hamletId" = NULL WHERE "hamletId" IS NOT NULL AND NOT EXISTS (SELECT 1 FROM "Hamlet" h WHERE h."id" = "Feedback"."hamletId");

-- AddForeignKey
ALTER TABLE "Feedback" ADD CONSTRAINT "Feedback_hamletId_fkey" FOREIGN KEY ("hamletId") REFERENCES "Hamlet"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdminUser" ADD CONSTRAINT "AdminUser_roleDefId_fkey" FOREIGN KEY ("roleDefId") REFERENCES "RoleDef"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdminUser" ADD CONSTRAINT "AdminUser_hamletId_fkey" FOREIGN KEY ("hamletId") REFERENCES "Hamlet"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FeedbackEvent" ADD CONSTRAINT "FeedbackEvent_feedbackId_fkey" FOREIGN KEY ("feedbackId") REFERENCES "Feedback"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskTarget" ADD CONSTRAINT "TaskTarget_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskTarget" ADD CONSTRAINT "TaskTarget_hamletId_fkey" FOREIGN KEY ("hamletId") REFERENCES "Hamlet"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Appointment" ADD CONSTRAINT "Appointment_scheduleId_fkey" FOREIGN KEY ("scheduleId") REFERENCES "ReceptionSchedule"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PledgeSignature" ADD CONSTRAINT "PledgeSignature_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "PledgeTemplate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BroadcastRead" ADD CONSTRAINT "BroadcastRead_broadcastId_fkey" FOREIGN KEY ("broadcastId") REFERENCES "Broadcast"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CultureSite" ADD CONSTRAINT "CultureSite_hamletId_fkey" FOREIGN KEY ("hamletId") REFERENCES "Hamlet"("id") ON DELETE SET NULL ON UPDATE CASCADE;
