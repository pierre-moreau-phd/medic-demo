-- CreateTable
CREATE TABLE "SuiviRdv" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "patientId" TEXT NOT NULL,
    "assigneId" TEXT,
    "motif" TEXT NOT NULL,
    "dueAt" DATETIME NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'planned',
    "doneAt" DATETIME,
    "note" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SuiviRdv_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "SuiviRdv_assigneId_fkey" FOREIGN KEY ("assigneId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "SuiviRdv_patientId_dueAt_idx" ON "SuiviRdv"("patientId", "dueAt");

-- CreateIndex
CREATE INDEX "SuiviRdv_status_dueAt_idx" ON "SuiviRdv"("status", "dueAt");
