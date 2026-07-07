-- CreateTable
CREATE TABLE "Constante" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "patientId" TEXT NOT NULL,
    "mesureParId" TEXT,
    "mesureLe" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "poidsKg" REAL,
    "tailleCm" REAL,
    "temperatureC" REAL,
    "tensionSystolique" INTEGER,
    "tensionDiastolique" INTEGER,
    "frequenceCardiaque" INTEGER,
    "spo2" INTEGER,
    "note" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Constante_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Constante_mesureParId_fkey" FOREIGN KEY ("mesureParId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Commentaire" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "patientId" TEXT NOT NULL,
    "auteurId" TEXT,
    "texte" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Commentaire_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Commentaire_auteurId_fkey" FOREIGN KEY ("auteurId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Patient" (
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
    "updatedAt" DATETIME NOT NULL,
    "medecinTraitantId" TEXT,
    CONSTRAINT "Patient_medecinTraitantId_fkey" FOREIGN KEY ("medecinTraitantId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Patient" ("adresse", "archivedAt", "civilite", "codePostal", "createdAt", "dateNaissance", "email", "groupeSanguin", "id", "nom", "numeroSecuFictif", "poidsKg", "prenom", "tailleCm", "telephoneFixe", "telephoneMobile", "updatedAt", "ville") SELECT "adresse", "archivedAt", "civilite", "codePostal", "createdAt", "dateNaissance", "email", "groupeSanguin", "id", "nom", "numeroSecuFictif", "poidsKg", "prenom", "tailleCm", "telephoneFixe", "telephoneMobile", "updatedAt", "ville" FROM "Patient";
DROP TABLE "Patient";
ALTER TABLE "new_Patient" RENAME TO "Patient";
CREATE UNIQUE INDEX "Patient_numeroSecuFictif_key" ON "Patient"("numeroSecuFictif");
CREATE INDEX "Patient_medecinTraitantId_idx" ON "Patient"("medecinTraitantId");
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
    "adresse" TEXT,
    "ville" TEXT,
    "codePostal" TEXT,
    "signaturePubKeyFake" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "etablissementId" TEXT,
    "secretaireDeId" TEXT,
    CONSTRAINT "User_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "User_secretaireDeId_fkey" FOREIGN KEY ("secretaireDeId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_User" ("adeliFictif", "civilite", "createdAt", "email", "etablissementId", "id", "nom", "prenom", "role", "rppsFictif", "signaturePubKeyFake", "specialite", "telephone") SELECT "adeliFictif", "civilite", "createdAt", "email", "etablissementId", "id", "nom", "prenom", "role", "rppsFictif", "signaturePubKeyFake", "specialite", "telephone" FROM "User";
DROP TABLE "User";
ALTER TABLE "new_User" RENAME TO "User";
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE UNIQUE INDEX "User_rppsFictif_key" ON "User"("rppsFictif");
CREATE UNIQUE INDEX "User_adeliFictif_key" ON "User"("adeliFictif");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "Constante_patientId_mesureLe_idx" ON "Constante"("patientId", "mesureLe");

-- CreateIndex
CREATE INDEX "Commentaire_patientId_createdAt_idx" ON "Commentaire"("patientId", "createdAt");
