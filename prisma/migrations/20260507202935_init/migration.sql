-- CreateTable
CREATE TABLE "Patient" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "civilite" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "prenom" TEXT NOT NULL,
    "dateNaissance" DATETIME NOT NULL,
    "numeroSecuFictif" TEXT,
    "telephoneMobile" TEXT,
    "telephoneFixe" TEXT,
    "email" TEXT,
    "adresse" TEXT,
    "ville" TEXT,
    "codePostal" TEXT,
    "groupeSanguin" TEXT,
    "poidsKg" REAL,
    "tailleCm" INTEGER,
    "archivedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "role" TEXT NOT NULL,
    "civilite" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "prenom" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "rppsFictif" TEXT,
    "adeliFictif" TEXT,
    "specialite" TEXT,
    "signaturePubKeyFake" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "Machine" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "type" TEXT NOT NULL,
    "modele" TEXT NOT NULL,
    "marque" TEXT,
    "taille" TEXT,
    "description" TEXT,
    "codeLPPRfictif" TEXT,
    "stock" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "Medication" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "nomCommercial" TEXT NOT NULL,
    "dci" TEXT NOT NULL,
    "atc" TEXT,
    "dosageDefault" TEXT,
    "formeGalenique" TEXT,
    "cipFictif" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "Ordonnance" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "patientId" TEXT NOT NULL,
    "demandeurId" TEXT NOT NULL,
    "signerId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "motif" TEXT,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "signedAt" DATETIME,
    "rejectedAt" DATETIME,
    CONSTRAINT "Ordonnance_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Ordonnance_demandeurId_fkey" FOREIGN KEY ("demandeurId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Ordonnance_signerId_fkey" FOREIGN KEY ("signerId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "OrdonnanceItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "ordonnanceId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "machineId" TEXT,
    "medicationId" TEXT,
    "quantite" INTEGER NOT NULL DEFAULT 1,
    "dureeJours" INTEGER,
    "posologie" TEXT,
    "notes" TEXT,
    CONSTRAINT "OrdonnanceItem_ordonnanceId_fkey" FOREIGN KEY ("ordonnanceId") REFERENCES "Ordonnance" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "OrdonnanceItem_machineId_fkey" FOREIGN KEY ("machineId") REFERENCES "Machine" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "OrdonnanceItem_medicationId_fkey" FOREIGN KEY ("medicationId") REFERENCES "Medication" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "timestamp" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userId" TEXT,
    "role" TEXT,
    "tool" TEXT NOT NULL,
    "argsJson" TEXT NOT NULL,
    "resultJson" TEXT,
    "status" TEXT NOT NULL DEFAULT 'success',
    "errorMsg" TEXT,
    CONSTRAINT "AuditLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "Patient_numeroSecuFictif_key" ON "Patient"("numeroSecuFictif");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "User_rppsFictif_key" ON "User"("rppsFictif");

-- CreateIndex
CREATE UNIQUE INDEX "User_adeliFictif_key" ON "User"("adeliFictif");

-- CreateIndex
CREATE UNIQUE INDEX "Medication_cipFictif_key" ON "Medication"("cipFictif");

-- CreateIndex
CREATE INDEX "Ordonnance_patientId_idx" ON "Ordonnance"("patientId");

-- CreateIndex
CREATE INDEX "Ordonnance_demandeurId_idx" ON "Ordonnance"("demandeurId");

-- CreateIndex
CREATE INDEX "Ordonnance_signerId_idx" ON "Ordonnance"("signerId");

-- CreateIndex
CREATE INDEX "Ordonnance_status_idx" ON "Ordonnance"("status");

-- CreateIndex
CREATE INDEX "OrdonnanceItem_ordonnanceId_idx" ON "OrdonnanceItem"("ordonnanceId");

-- CreateIndex
CREATE INDEX "AuditLog_timestamp_idx" ON "AuditLog"("timestamp");

-- CreateIndex
CREATE INDEX "AuditLog_userId_idx" ON "AuditLog"("userId");

-- CreateIndex
CREATE INDEX "AuditLog_tool_idx" ON "AuditLog"("tool");
