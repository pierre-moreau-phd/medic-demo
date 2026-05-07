// Types et libellés pour le formulaire Oxygénothérapie À Domicile (S3326).
// Partagés entre serveur MCP et UI.

import type {
  PerfadomEtablissementSnapshot,
  PerfadomPrescripteurSnapshot,
} from "./perfadom";

export type OahType = "OCT" | "OLT";

export type OahIndication =
  | "hypoxemie_repos"
  | "hypoxemie_effort"
  | "syndrome_apnee_sommeil"
  | "post_chirurgie"
  | "autre";

export type OahSource =
  | "concentrateur_fixe"
  | "concentrateur_portable"
  | "o2_liquide"
  | "o2_gazeux";

export type OahDebit = {
  repos?: number;
  effort?: number;
  sommeil?: number;
};

export type OahMetadata = {
  initiation: boolean;
  type: OahType;
  indications: OahIndication[];
  indicationAutre?: string;
  source: OahSource;
  debit: OahDebit;
  dureeParJourHeures: number;
  dureeMois: number;
  saturationCibleMin?: number;
  saturationCibleMax?: number;
  deambulation?: boolean;
  // Réutilise les snapshots PERFADOM (mêmes données prescripteur + établissement)
  prescripteur?: PerfadomPrescripteurSnapshot;
  etablissement?: PerfadomEtablissementSnapshot;
};

export const OAH_TYPE_LABEL: Record<OahType, string> = {
  OCT: "Oxygénothérapie de Court Terme",
  OLT: "Oxygénothérapie de Longue Durée (≥ 15 h/j)",
};

export const OAH_INDICATION_LABEL: Record<OahIndication, string> = {
  hypoxemie_repos: "Hypoxémie au repos",
  hypoxemie_effort: "Hypoxémie à l'effort",
  syndrome_apnee_sommeil: "Syndrome d'apnée du sommeil",
  post_chirurgie: "Suite post-chirurgie",
  autre: "Autre",
};

export const OAH_SOURCE_LABEL: Record<OahSource, string> = {
  concentrateur_fixe: "Concentrateur d'oxygène fixe",
  concentrateur_portable: "Concentrateur d'oxygène portable",
  o2_liquide: "Oxygène liquide (cuve + portable)",
  o2_gazeux: "Oxygène gazeux (bouteilles)",
};

export function parseOahMetadata(json: string | null | undefined): OahMetadata | null {
  if (!json) return null;
  try {
    return JSON.parse(json) as OahMetadata;
  } catch {
    return null;
  }
}
