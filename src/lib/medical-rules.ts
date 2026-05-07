// Moteur de règles d'interactions médicamenteuses et de contre-indications.
// Version démo : 7 règles couvrant les cas les plus parlants pour un médecin.
// Pour la prod, brancher sur une vraie base (BCB, Vidal, Thériaque) avec
// vérification réglementaire continue.

export type Severity = "critical" | "warning" | "info";

export type SafetyAlert = {
  severity: Severity;
  rule: string;
  message: string;
  involvedMedications: string[];
};

export type MedicationRef = {
  id: string;
  dci: string;
  nomCommercial: string;
  atc: string | null;
};

export type PatientCtx = {
  dateNaissance: Date;
  poidsKg: number | null;
};

function lc(s: string | null | undefined): string {
  return (s ?? "").toLowerCase();
}

function ageInYears(dateNaissance: Date): number {
  const ms = Date.now() - dateNaissance.getTime();
  return Math.floor(ms / (365.25 * 24 * 3600 * 1000));
}

function find(
  meds: MedicationRef[],
  match: (m: MedicationRef) => boolean,
): MedicationRef | undefined {
  return meds.find(match);
}

const startsWithAtc = (m: MedicationRef, prefix: string): boolean =>
  (m.atc ?? "").startsWith(prefix);

const containsAny = (m: MedicationRef, keywords: string[]): boolean => {
  const hay = `${lc(m.dci)} ${lc(m.nomCommercial)}`;
  return keywords.some((k) => hay.includes(k.toLowerCase()));
};

export function evaluatePrescriptionSafety(
  candidateMedications: MedicationRef[],
  existingMedications: MedicationRef[],
  patient: PatientCtx,
): SafetyAlert[] {
  const alerts: SafetyAlert[] = [];
  const allMeds = [...candidateMedications, ...existingMedications];
  const hasInAll = (
    fn: (m: MedicationRef) => boolean,
  ): MedicationRef | undefined => find(allMeds, fn);

  // ---- Interactions médicamenteuses ----

  // 1) AVK (warfarine) + AINS / Aspirine
  const avk = hasInAll(
    (m) => startsWithAtc(m, "B01AA") || containsAny(m, ["warfarine", "coumadine"]),
  );
  const ains = hasInAll((m) => startsWithAtc(m, "M01A"));
  const aspirine = hasInAll(
    (m) => startsWithAtc(m, "B01AC06") || containsAny(m, ["aspirine", "kardégic"]),
  );
  if (avk && (ains || aspirine)) {
    const partner = ains || aspirine!;
    alerts.push({
      severity: "critical",
      rule: "AVK + AINS/Aspirine",
      message: `Risque hémorragique sévère : ${avk.nomCommercial} (AVK) associé à ${partner.nomCommercial}. Privilégier paracétamol pour l'antalgie. Si association inévitable, surveillance INR rapprochée + protection gastrique.`,
      involvedMedications: [avk.nomCommercial, partner.nomCommercial],
    });
  }

  // 2) AVK + Sulfaméthoxazole/triméthoprime (Bactrim)
  const cotri = hasInAll(
    (m) => startsWithAtc(m, "J01EE01") || containsAny(m, ["bactrim", "sulfaméthoxazole", "triméthoprime"]),
  );
  if (avk && cotri) {
    alerts.push({
      severity: "critical",
      rule: "AVK + cotrimoxazole",
      message: `Potentialisation INR majeure : ${avk.nomCommercial} + ${cotri.nomCommercial}. Risque hémorragique grave. Préférer une autre antibiothérapie (amoxicilline si compatible).`,
      involvedMedications: [avk.nomCommercial, cotri.nomCommercial],
    });
  }

  // 3) IEC + diurétique épargneur K+ (spironolactone)
  const iec = hasInAll((m) => startsWithAtc(m, "C09A"));
  const epargneurK = hasInAll(
    (m) => startsWithAtc(m, "C03DA") || containsAny(m, ["spironolactone", "aldactone", "éplérénone"]),
  );
  if (iec && epargneurK) {
    alerts.push({
      severity: "warning",
      rule: "IEC + diurétique épargneur potassique",
      message: `Risque d'hyperkaliémie : ${iec.nomCommercial} + ${epargneurK.nomCommercial}. Surveillance kaliémie à J7 puis mensuelle. Espacer les apports alimentaires en K+.`,
      involvedMedications: [iec.nomCommercial, epargneurK.nomCommercial],
    });
  }

  // 4) Benzodiazépine + opioïde (dépression respiratoire)
  const bzd = hasInAll(
    (m) =>
      startsWithAtc(m, "N05BA") ||
      startsWithAtc(m, "N05CD") ||
      startsWithAtc(m, "N05CF") ||
      containsAny(m, ["bromazépam", "alprazolam", "zolpidem", "zopiclone", "diazépam"]),
  );
  const opioid = hasInAll(
    (m) =>
      startsWithAtc(m, "N02A") ||
      containsAny(m, ["morphine", "oxycodone", "fentanyl", "tramadol", "codéine"]),
  );
  if (bzd && opioid) {
    alerts.push({
      severity: "warning",
      rule: "benzodiazépine + opioïde",
      message: `Risque de dépression respiratoire : ${bzd.nomCommercial} + ${opioid.nomCommercial}. Réduire les doses si association inévitable. Information patient et entourage sur les signes d'alerte.`,
      involvedMedications: [bzd.nomCommercial, opioid.nomCommercial],
    });
  }

  // 5) Lévothyrox + IPP (réduction absorption)
  const levothyrox = hasInAll(
    (m) => startsWithAtc(m, "H03AA01") || containsAny(m, ["lévothyroxine", "levothyrox"]),
  );
  const ipp = hasInAll((m) => startsWithAtc(m, "A02BC"));
  if (levothyrox && ipp) {
    alerts.push({
      severity: "info",
      rule: "lévothyroxine + IPP",
      message: `Réduction de l'absorption de ${levothyrox.nomCommercial} par ${ipp.nomCommercial}. Espacer les prises de 4 h minimum, contrôler la TSH après 6 semaines.`,
      involvedMedications: [levothyrox.nomCommercial, ipp.nomCommercial],
    });
  }

  // ---- Contre-indications ----

  const age = ageInYears(patient.dateNaissance);

  // 6) Tramadol pédiatrique (< 12 ans)
  const tramadolNew = candidateMedications.find((m) => containsAny(m, ["tramadol"]));
  if (tramadolNew && age < 12) {
    alerts.push({
      severity: "critical",
      rule: "tramadol pédiatrique",
      message: `Contre-indication : ${tramadolNew.nomCommercial} interdit chez l'enfant < 12 ans (patient ${age} ans). ANSM 2013. Utiliser paracétamol ± codéine selon EVA.`,
      involvedMedications: [tramadolNew.nomCommercial],
    });
  }

  // 7) HBPM (énoxaparine, tinzaparine) chez patient < 50 kg → adaptation
  const heparineLMW = candidateMedications.find((m) =>
    containsAny(m, ["énoxaparine", "lovenox", "tinzaparine", "innohep"]),
  );
  if (heparineLMW && patient.poidsKg && patient.poidsKg < 50) {
    alerts.push({
      severity: "warning",
      rule: "HBPM patient de faible poids",
      message: `Patient ${patient.poidsKg} kg : adaptation posologique de ${heparineLMW.nomCommercial} requise (anti-Xa fonction du poids). Surveillance anti-Xa au pic à H4 du 2e ou 3e injection si traitement curatif.`,
      involvedMedications: [heparineLMW.nomCommercial],
    });
  }

  return alerts;
}

export function summarizeAlerts(alerts: SafetyAlert[]): string {
  if (alerts.length === 0) return "Aucune alerte de sécurité.";
  const counts = alerts.reduce(
    (acc, a) => {
      acc[a.severity] = (acc[a.severity] ?? 0) + 1;
      return acc;
    },
    {} as Record<Severity, number>,
  );
  const parts: string[] = [];
  if (counts.critical) parts.push(`${counts.critical} critique${counts.critical > 1 ? "s" : ""}`);
  if (counts.warning) parts.push(`${counts.warning} avertissement${counts.warning > 1 ? "s" : ""}`);
  if (counts.info) parts.push(`${counts.info} info`);
  return `${alerts.length} alerte${alerts.length > 1 ? "s" : ""} : ${parts.join(", ")}.`;
}

export function parseAlerts(json: string | null | undefined): SafetyAlert[] {
  if (!json) return [];
  try {
    const parsed = JSON.parse(json);
    return Array.isArray(parsed) ? (parsed as SafetyAlert[]) : [];
  } catch {
    return [];
  }
}
