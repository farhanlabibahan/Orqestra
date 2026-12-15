ALTER TABLE "Interview" ADD COLUMN "requestId" TEXT,
ADD COLUMN "meetingDetails" TEXT,
ADD COLUMN "mailStatus" TEXT,
ADD COLUMN "mailAttemptAt" TIMESTAMP(3);
CREATE UNIQUE INDEX "Interview_requestId_key" ON "Interview"("requestId");
