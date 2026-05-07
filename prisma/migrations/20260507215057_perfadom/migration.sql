-- CreateTable
CREATE TABLE "Etablissement" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "type" TEXT NOT NULL,
    "raisonSociale" TEXT NOT NULL,
    "adresse" TEXT NOT NULL,
    "ville" TEXT,
    "codePostal" TEXT,
    "finess" TEXT NOT NULL,
    "numAm" TEXT,
    "telephone" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Ordonnance" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "patientId" TEXT NOT NULL,
    "demandeurId" TEXT NOT NULL,
    "signerId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "type" TEXT NOT NULL DEFAULT 'standard',
    "metadataJson" TEXT,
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
INSERT INTO "new_Ordonnance" ("createdAt", "demandeurId", "id", "motif", "notes", "patientId", "rejectedAt", "signedAt", "signerId", "status", "updatedAt") SELECT "createdAt", "demandeurId", "id", "motif", "notes", "patientId", "rejectedAt", "signedAt", "signerId", "status", "updatedAt" FROM "Ordonnance";
DROP TABLE "Ordonnance";
ALTER TABLE "new_Ordonnance" RENAME TO "Ordonnance";
CREATE INDEX "Ordonnance_patientId_idx" ON "Ordonnance"("patientId");
CREATE INDEX "Ordonnance_demandeurId_idx" ON "Ordonnance"("demandeurId");
CREATE INDEX "Ordonnance_signerId_idx" ON "Ordonnance"("signerId");
CREATE INDEX "Ordonnance_status_idx" ON "Ordonnance"("status");
CREATE TABLE "new_User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "role" TEXT NOT NULL,
    "civilite" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "prenom" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "telephone" TEXT,
    "rppsFictif" TEXT,
    "adeliFictif" TEXT,
    "specialite" TEXT,
    "signaturePubKeyFake" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "etablissementId" TEXT,
    CONSTRAINT "User_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_User" ("adeliFictif", "civilite", "createdAt", "email", "id", "nom", "prenom", "role", "rppsFictif", "signaturePubKeyFake", "specialite") SELECT "adeliFictif", "civilite", "createdAt", "email", "id", "nom", "prenom", "role", "rppsFictif", "signaturePubKeyFake", "specialite" FROM "User";
DROP TABLE "User";
ALTER TABLE "new_User" RENAME TO "User";
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE UNIQUE INDEX "User_rppsFictif_key" ON "User"("rppsFictif");
CREATE UNIQUE INDEX "User_adeliFictif_key" ON "User"("adeliFictif");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "Etablissement_finess_key" ON "Etablissement"("finess");
