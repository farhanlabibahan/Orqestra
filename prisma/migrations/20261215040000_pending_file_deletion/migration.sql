CREATE TABLE "PendingFileDeletion" (
    "id" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "storageKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PendingFileDeletion_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "PendingFileDeletion_candidateId_storageKey_key" ON "PendingFileDeletion"("candidateId", "storageKey");
