// Référentiel matériel & forfaits pour la perfusion à domicile (PERFADOM).
//
// Source : nomenclature LPP officielle (arrêté du 12/04/2016 modifié par
// l'arrêté du 26/06/2019) — fiche pratique « LPP : nomenclature des
// perfusions à domicile » de l'Assurance Maladie (août 2019).
// Les codes de forfaits sont les codes LPP réels ; les kits de matériel sont
// les kits types couverts par les forfaits de consommables et d'accessoires.
//
// Utilisé par le tool MCP `suggest_materiel_perfusion` pour que l'assistant
// propose directement les forfaits et le matériel à mettre sur l'ordonnance.

export type ModePerfusion = "gravite" | "diffuseur" | "systeme_actif";

export type VoiePerfusion =
  | "vc_chambre_implantable"
  | "vc_catheter_central"
  | "vc_picc"
  | "peri_nerveuse"
  | "v_peripherique"
  | "sous_cutanee";

export type ForfaitType =
  | "installation"
  | "suivi"
  | "consommables"
  | "entretien";

export type Forfait = {
  nom: string;
  codeLPP: string;
  type: ForfaitType;
  libelle: string;
};

export type SuggestionPerfusion = {
  forfaits: Forfait[];
  materiel: string[];
  reglesFacturation: string[];
  avertissements: string[];
};

const F = (
  nom: string,
  codeLPP: string,
  type: ForfaitType,
  libelle: string,
): Forfait => ({ nom, codeLPP, type, libelle });

// --- Forfaits d'installation ---
const INSTALLATION: Record<string, Forfait> = {
  sa_premiere: F("PERFADOM 1", "1176882", "installation", "Première installation, système actif électrique"),
  sa_seconde: F("PERFADOM 2", "1159062", "installation", "Deuxième installation, système actif électrique"),
  sa_remplissage_ets: F("PERFADOM 3", "1183570", "installation", "Installation système actif, remplissage en établissement de santé"),
  diffuseur_premiere: F("PERFADOM 4", "1164778", "installation", "Première installation, diffuseur"),
  diffuseur_seconde: F("PERFADOM 5", "1191108", "installation", "Deuxième installation, diffuseur"),
  gravite: F("PERFADOM 6", "1172619", "installation", "Installation ET suivi, perfusion par gravité"),
};

// --- Forfaits de suivi hebdomadaire ---
const SUIVI: Record<string, Forfait> = {
  systeme_actif: F("PERFADOM 7", "1178556", "suivi", "Forfait hebdomadaire de suivi, système actif"),
  diffuseur: F("PERFADOM 8", "1179165", "suivi", "Forfait hebdomadaire de suivi, diffuseur"),
};

// --- Forfaits de consommables et d'accessoires ---
// Système actif (hebdomadaires)
const CONSO_SA: Array<{ match: (j: number, s: number) => boolean; f: Forfait }> = [
  { match: (j, s) => j === 0 && s === 1, f: F("PERFADOM 27", "1168470", "consommables", "1 perfusion par semaine, système actif") },
  { match: (j, s) => j === 0 && s >= 2 && s <= 3, f: F("PERFADOM 28", "1136061", "consommables", "2 à 3 perfusions par semaine, système actif") },
  { match: (j, s) => j === 0 && s >= 4 && s <= 6, f: F("PERFADOM 29", "1126364", "consommables", "4 à 6 perfusions par semaine, système actif") },
  { match: (j) => j === 1, f: F("PERFADOM 30", "1187489", "consommables", "1 perfusion par jour, système actif") },
  { match: (j) => j === 2, f: F("PERFADOM 31", "1169675", "consommables", "2 perfusions par jour, système actif") },
  { match: (j) => j === 3, f: F("PERFADOM 32", "1134211", "consommables", "3 perfusions par jour, système actif") },
  { match: (j) => j > 3, f: F("PERFADOM 33", "1150865", "consommables", "Plus de 3 perfusions par jour, système actif") },
];
// Diffuseur (hebdomadaires)
const CONSO_DIFF: Array<{ match: (j: number, s: number) => boolean; f: Forfait }> = [
  { match: (j, s) => j === 0 && s === 1, f: F("PERFADOM 34", "1156023", "consommables", "1 perfusion par semaine, diffuseur") },
  { match: (j, s) => j === 0 && s >= 2 && s <= 3, f: F("PERFADOM 35", "1101648", "consommables", "2 à 3 perfusions par semaine, diffuseur") },
  { match: (j, s) => j === 0 && s >= 4 && s <= 6, f: F("PERFADOM 36", "1107250", "consommables", "4 à 6 perfusions par semaine, diffuseur") },
  { match: (j) => j === 1, f: F("PERFADOM 37", "1154018", "consommables", "1 perfusion par jour, diffuseur") },
  { match: (j) => j === 2, f: F("PERFADOM 38", "1131030", "consommables", "2 perfusions par jour, diffuseur") },
  { match: (j) => j === 3, f: F("PERFADOM 39", "1102270", "consommables", "3 perfusions par jour, diffuseur") },
  { match: (j) => j > 3, f: F("PERFADOM 40", "1122395", "consommables", "Plus de 3 perfusions par jour, diffuseur") },
];
// Gravité
const CONSO_GRAV: Array<{ match: (j: number, s: number) => boolean; f: Forfait }> = [
  { match: (j, s) => j === 0 && s > 0, f: F("PERFADOM 17", "1185160", "consommables", "Moins de 15 perfusions par 28 jours, gravité (facturé à la perfusion)") },
  { match: (j) => j === 1, f: F("PERFADOM 18", "1121326", "consommables", "1 perfusion par jour, gravité") },
  { match: (j) => j === 2, f: F("PERFADOM 19", "1143279", "consommables", "2 perfusions par jour, gravité") },
  { match: (j) => j > 2, f: F("PERFADOM 20", "1153616", "consommables", "Plus de 2 perfusions par jour, gravité") },
];
// Immunoglobulines (remplacent les forfaits de consommables classiques)
const CONSO_IG = {
  hebdo: F("PERFADOM 41", "1153467", "consommables", "Immunoglobulines — 1 perfusion par semaine"),
  jour: F("PERFADOM 42", "1149141", "consommables", "Immunoglobulines — 1 perfusion par jour (facturé à la journée)"),
};

// --- Entretien intercure de la voie veineuse centrale ---
const ENTRETIEN = {
  vvc_hors_picc: F("PERFADOM 21", "1103392", "entretien", "Entretien intercure, voie centrale hors PICC-LINE"),
  picc: F("PERFADOM 22", "1170419", "entretien", "Entretien intercure, cathéter PICC-LINE"),
};

// --- Kits de matériel types (couverts par les forfaits) ---

const MATERIEL_COMMUN = [
  "Sets de pansement stériles (compresses, champ, gants stériles)",
  "Pansements adhésifs transparents semi-perméables",
  "NaCl 0,9 % pour rinçage (ampoules ou poches)",
  "Seringues et aiguilles (préparation + rinçage)",
  "Antiseptique cutané (chlorhexidine alcoolique 2 %)",
  "Gants non stériles + solution hydro-alcoolique",
  "Collecteur DASRI (déchets piquants/tranchants)",
];

const MATERIEL_PAR_MODE: Record<ModePerfusion, string[]> = {
  gravite: [
    "Perfuseurs par gravité avec régulateur de débit",
    "Pied à sérum",
    "Robinets 3 voies + prolongateurs",
    "Bouchons obturateurs stériles",
  ],
  diffuseur: [
    "Diffuseurs portables élastomériques (volume et débit adaptés à la prescription)",
    "Prolongateur avec filtre en ligne",
    "Sacoche de portage",
  ],
  systeme_actif: [
    "Pompe à perfusion programmable ou pousse-seringue (ambulatoire ou fixe)",
    "Tubulures / cassettes dédiées à la pompe",
    "Batterie de rechange + chargeur",
    "Sacoche de portage (ambulatoire) ou pied à sérum (fixe)",
  ],
};

const MATERIEL_PAR_VOIE: Record<VoiePerfusion, string[]> = {
  vc_chambre_implantable: [
    "Aiguilles de Huber sécurisées avec prolongateur (gripper)",
    "Kit stérile d'accès à la chambre implantable",
    "Seringues pré-remplies NaCl pour rinçage pulsé",
  ],
  vc_catheter_central: [
    "Kit de réfection de pansement de voie veineuse centrale",
    "Valves bidirectionnelles / bouchons luer-lock",
    "Seringues pré-remplies NaCl pour rinçage pulsé",
  ],
  vc_picc: [
    "Kit de réfection de pansement PICC-LINE",
    "Système de stabilisation du cathéter (StatLock ou équivalent)",
    "Valves bidirectionnelles / bouchons luer-lock",
    "Seringues pré-remplies NaCl pour rinçage pulsé",
  ],
  peri_nerveuse: [
    "Filtre antibactérien pour cathéter péri-nerveux",
    "Prolongateur dédié + fixation du cathéter",
  ],
  v_peripherique: [
    "Cathéters veineux courts périphériques sécurisés",
    "Prolongateurs + valves",
    "Garrot",
  ],
  sous_cutanee: [
    "Aiguilles/cathéters sous-cutanés sécurisés (type épicrânienne ou cathéter souple)",
    "Pansements de fixation",
  ],
};

// --- Suggestion ---

export function suggestPerfusionPlan(input: {
  mode: ModePerfusion;
  voie: VoiePerfusion;
  perfusionsParJour?: number;
  perfusionsParSemaine?: number;
  initiation?: boolean; // première installation ↔ renouvellement
  remplissageEtablissement?: boolean;
  immunoglobuline?: boolean;
  entretienIntercure?: boolean;
}): SuggestionPerfusion {
  const {
    mode,
    voie,
    perfusionsParJour = 0,
    perfusionsParSemaine = 0,
    initiation = true,
    remplissageEtablissement = false,
    immunoglobuline = false,
    entretienIntercure = false,
  } = input;

  const forfaits: Forfait[] = [];
  const avertissements: string[] = [];

  // Installation + suivi
  if (mode === "gravite") {
    forfaits.push(INSTALLATION.gravite); // intègre le suivi
  } else if (mode === "diffuseur") {
    forfaits.push(
      initiation ? INSTALLATION.diffuseur_premiere : INSTALLATION.diffuseur_seconde,
      SUIVI.diffuseur,
    );
    if (remplissageEtablissement) {
      avertissements.push(
        "Diffuseur rempli en établissement de santé : l'installation n'est pas prise en charge séparément (comprise dans le forfait de suivi).",
      );
      forfaits.shift(); // retire l'installation
    }
  } else {
    forfaits.push(
      remplissageEtablissement
        ? INSTALLATION.sa_remplissage_ets
        : initiation
          ? INSTALLATION.sa_premiere
          : INSTALLATION.sa_seconde,
      SUIVI.systeme_actif,
    );
  }

  // Consommables
  const j = Math.max(0, Math.round(perfusionsParJour));
  const s = Math.max(0, Math.round(perfusionsParSemaine));
  if (immunoglobuline) {
    forfaits.push(j >= 1 ? CONSO_IG.jour : CONSO_IG.hebdo);
  } else {
    const table =
      mode === "gravite" ? CONSO_GRAV : mode === "diffuseur" ? CONSO_DIFF : CONSO_SA;
    const conso = table.find((c) => c.match(j, s))?.f;
    if (conso) forfaits.push(conso);
    else
      avertissements.push(
        "Fréquence non renseignée : préciser le nombre de perfusions par jour ou par semaine pour déterminer le forfait de consommables.",
      );
  }

  // Entretien intercure (voie centrale, voie non mobilisée ≥ 7 jours)
  if (entretienIntercure) {
    if (voie === "vc_picc") forfaits.push(ENTRETIEN.picc);
    else if (voie === "vc_chambre_implantable" || voie === "vc_catheter_central")
      forfaits.push(ENTRETIEN.vvc_hors_picc);
    else
      avertissements.push(
        "L'entretien intercure ne concerne que les voies veineuses centrales.",
      );
  }

  // Garde-fous de durée (exclusions de la nomenclature)
  if (mode === "diffuseur")
    avertissements.push(
      "Exclusion : la perfusion par diffuseur d'une durée < 30 min n'est pas prise en charge par PERFADOM.",
    );
  if (mode === "systeme_actif")
    avertissements.push(
      "Exclusion : la perfusion par système actif d'une durée < 60 min n'est pas prise en charge par PERFADOM.",
    );
  if (mode === "gravite" && j > 3)
    avertissements.push(
      "Il ne peut pas être facturé plus de 3 perfusions par gravité par jour.",
    );

  const materiel = [
    ...MATERIEL_PAR_MODE[mode],
    ...MATERIEL_PAR_VOIE[voie],
    ...MATERIEL_COMMUN,
  ];

  const reglesFacturation = [
    "Facturation hebdomadaire (période de 7 jours, à terme échu, non proratisable), sauf PERFADOM 17 (à la perfusion) et 42/44 (à la journée).",
    "Une seule installation facturable si plusieurs premières installations dans un intervalle de 4 jours (retenir la plus onéreuse).",
    "26 semaines sans perfusion sont nécessaires pour re-facturer une première installation (PERFADOM 1 ou 4).",
    "Les articles de pansement de maintien/protection de la perfusion sont couverts par le forfait de consommables (pas de facturation séparée).",
    "Cumul maximal : 5 perfusions/jour (SA/diffuseur + gravité), 4/jour (SA ou diffuseur), 3/jour (gravité).",
  ];

  return { forfaits, materiel, reglesFacturation, avertissements };
}
