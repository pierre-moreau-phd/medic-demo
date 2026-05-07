// Types et libellés pour le formulaire PERFADOM (S3327).
// Partagés entre le serveur MCP (création) et l'UI (rendu).

export type PerfadomVoieAbord =
  | "vc_chambre_implantable"
  | "vc_catheter_central"
  | "vc_picc"
  | "peri_nerveuse"
  | "v_peripherique"
  | "sous_cutanee";

export type PerfadomModeAdmin =
  | "gravite"
  | "diffuseur"
  | "systeme_actif_ambulatoire"
  | "systeme_actif_fixe";

export type PerfadomDestinataire =
  | "patient"
  | "pharmacien_ville"
  | "prestataire"
  | "ide_liberal"
  | "had";

export type PerfadomEntretien = "vc_sauf_picc" | "picc" | "aucun";

export type PerfadomProduit = {
  denomination: string;
  voieAbord: PerfadomVoieAbord;
  modeAdmin: PerfadomModeAdmin;
  remplissageEtablissement?: boolean;
  transfuseur?: boolean;
  dureeAdminHeures?: number;
  dureeAdminMinutes?: number;
  nbPerfusionsTotal: number;
  frequenceParJour: number;
  dateDebutCure: string; // ISO YYYY-MM-DD
  dureeCureJours: number;
  renouvellements?: number;
  entretienIntercure?: PerfadomEntretien;
  perfuserSeul?: boolean;
};

export type PerfadomPrescripteurSnapshot = {
  civilite?: string;
  nom: string;
  prenom: string;
  rpps?: string | null;
  telephone?: string | null;
};

export type PerfadomEtablissementSnapshot = {
  raisonSociale: string;
  adresse: string;
  ville?: string | null;
  codePostal?: string | null;
  finess: string;
  numAm?: string | null;
};

export type PerfadomMetadata = {
  initiation: boolean; // true = initiation, false = renouvellement / modification
  destinataires: PerfadomDestinataire[];
  patient: { poidsKg?: number | null; enALD?: boolean };
  produits: PerfadomProduit[];
  curePerfNpad?: {
    beneficie26Semaines: boolean;
    cureEnCours: boolean;
  };
  prescripteur?: PerfadomPrescripteurSnapshot;
  etablissement?: PerfadomEtablissementSnapshot;
};

export const VOIE_ABORD_LABEL: Record<PerfadomVoieAbord, string> = {
  vc_chambre_implantable: "Veineuse centrale — chambre implantable",
  vc_catheter_central: "Veineuse centrale — cathéter central",
  vc_picc: "Veineuse centrale — cathéter central à insertion périphérique (PICC)",
  peri_nerveuse: "Péri-nerveuse",
  v_peripherique: "Veineuse périphérique",
  sous_cutanee: "Sous-cutanée",
};

export const MODE_ADMIN_LABEL: Record<PerfadomModeAdmin, string> = {
  gravite: "Gravité",
  diffuseur: "Diffuseur",
  systeme_actif_ambulatoire: "Système actif électrique — ambulatoire",
  systeme_actif_fixe: "Système actif électrique — fixe",
};

export const DESTINATAIRE_LABEL: Record<PerfadomDestinataire, string> = {
  patient: "1 — Patient",
  pharmacien_ville: "2.1 — Pharmacien d'officine ou hospitalier",
  prestataire: "2.2 — Prestataire ou pharmacien (prestations + dispositifs)",
  ide_liberal: "2.3 — Infirmier libéral en charge des soins (copie info)",
  had: "3 — Hospitalisation à domicile",
};

export const ENTRETIEN_LABEL: Record<PerfadomEntretien, string> = {
  vc_sauf_picc: "VC sauf PICC LINE",
  picc: "Cathéter central à insertion périphérique (PICC LINE)",
  aucun: "Aucun",
};

export function computeNbPerfusionsTotal(
  frequenceParJour: number,
  dureeCureJours: number,
  renouvellements?: number,
): number {
  return frequenceParJour * dureeCureJours * ((renouvellements ?? 0) + 1);
}

export function parsePerfadomMetadata(json: string | null | undefined): PerfadomMetadata | null {
  if (!json) return null;
  try {
    return JSON.parse(json) as PerfadomMetadata;
  } catch {
    return null;
  }
}
