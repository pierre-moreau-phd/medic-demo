import { PrismaClient } from "@prisma/client";
import { faker } from "@faker-js/faker/locale/fr";

const prisma = new PrismaClient();

// --- Données métier réalistes ---

const MACHINES: Array<{
  type: string;
  modele: string;
  marque: string;
  taille?: string;
  description: string;
  codeLPPRfictif: string;
}> = [
  // CPAP — apnée du sommeil
  { type: "CPAP", modele: "AirSense 11", marque: "ResMed", taille: "Standard", description: "PPC auto-pilotée avec humidificateur intégré", codeLPPRfictif: "1140004" },
  { type: "CPAP", modele: "AirSense 10 AutoSet", marque: "ResMed", taille: "Standard", description: "PPC auto-pilotée référence", codeLPPRfictif: "1140004" },
  { type: "CPAP", modele: "DreamStation 2", marque: "Philips", taille: "Standard", description: "PPC auto-pilotée nouvelle génération", codeLPPRfictif: "1140004" },
  { type: "CPAP", modele: "Prisma SMART", marque: "Löwenstein", taille: "Standard", description: "PPC auto-pilotée connectée", codeLPPRfictif: "1140004" },
  { type: "CPAP", modele: "AirCurve 10 VAuto", marque: "ResMed", taille: "Standard", description: "BiPAP auto-pilotée pour formes sévères", codeLPPRfictif: "1141015" },
  // Masques CPAP
  { type: "CPAP", modele: "Masque nasal AirFit N20", marque: "ResMed", taille: "S", description: "Masque nasal taille petite", codeLPPRfictif: "1170128" },
  { type: "CPAP", modele: "Masque nasal AirFit N20", marque: "ResMed", taille: "M", description: "Masque nasal taille moyenne", codeLPPRfictif: "1170128" },
  { type: "CPAP", modele: "Masque nasal AirFit N20", marque: "ResMed", taille: "L", description: "Masque nasal taille large", codeLPPRfictif: "1170128" },
  { type: "CPAP", modele: "Masque facial AirFit F30i", marque: "ResMed", taille: "M", description: "Masque facial connexion sommet de tête", codeLPPRfictif: "1170128" },
  { type: "CPAP", modele: "Masque pédiatrique Pixi", marque: "ResMed", taille: "Pédiatrique", description: "Masque adapté aux enfants 2-7 ans", codeLPPRfictif: "1170128" },
  // Oxygénothérapie
  { type: "oxygene", modele: "Inogen One G5", marque: "Inogen", description: "Concentrateur d'oxygène portable", codeLPPRfictif: "1190068" },
  { type: "oxygene", modele: "EverFlo", marque: "Philips Respironics", description: "Concentrateur d'oxygène fixe 5L/min", codeLPPRfictif: "1190068" },
  { type: "oxygene", modele: "Bouteille O2 portable B5", marque: "Air Liquide", description: "Bouteille oxygène gazeux 5L", codeLPPRfictif: "1190068" },
  { type: "oxygene", modele: "Réservoir O2 liquide Helios", marque: "Linde Healthcare", description: "Système oxygène liquide à domicile", codeLPPRfictif: "1190068" },
  // Perfusion
  { type: "perfusion", modele: "Pompe SapphireH100", marque: "Eitan Medical", description: "Pompe à perfusion ambulatoire multi-thérapie", codeLPPRfictif: "1196071" },
  { type: "perfusion", modele: "Pompe Bodyguard 575", marque: "Caesarea Medical", description: "Pompe à perfusion volumétrique", codeLPPRfictif: "1196071" },
  { type: "perfusion", modele: "Cathéter PICC", marque: "BD", description: "Cathéter veineux central inséré périphériquement", codeLPPRfictif: "1196071" },
  { type: "perfusion", modele: "Diffuseur Easypump 100 ml", marque: "B. Braun", description: "Diffuseur élastomérique jetable, débit fixe, ambulatoire", codeLPPRfictif: "1196072" },
  { type: "perfusion", modele: "Diffuseur Easypump 275 ml", marque: "B. Braun", description: "Diffuseur élastomérique jetable, gros volume, ambulatoire", codeLPPRfictif: "1196072" },
  { type: "perfusion", modele: "Chambre implantable Port-A-Cath", marque: "Smiths Medical", description: "Site implantable veineux pour perfusions répétées", codeLPPRfictif: "1190063" },
  { type: "perfusion", modele: "Cathéter veineux central", marque: "Arrow", description: "Cathéter veineux central tunnélisé", codeLPPRfictif: "1196070" },
  // Dialyse
  { type: "dialyse", modele: "HomeChoice Claria", marque: "Baxter", description: "Cycleur de dialyse péritonéale automatisée", codeLPPRfictif: "1199031" },
  { type: "dialyse", modele: "Stay Safe", marque: "Fresenius Medical Care", description: "Système dialyse péritonéale continue ambulatoire", codeLPPRfictif: "1199031" },
  // Nutrition entérale
  { type: "nutrition_enterale", modele: "Pompe Compat Ella", marque: "Nestlé Health Science", description: "Pompe nutrition entérale ambulatoire", codeLPPRfictif: "1146013" },
];

const MEDICATIONS: Array<{
  nomCommercial: string;
  dci: string;
  atc: string;
  formeGalenique: string;
  dosageDefault: string;
}> = [
  // Antalgiques
  { nomCommercial: "Doliprane", dci: "Paracétamol", atc: "N02BE01", formeGalenique: "comprimé", dosageDefault: "1000 mg" },
  { nomCommercial: "Dafalgan", dci: "Paracétamol", atc: "N02BE01", formeGalenique: "comprimé effervescent", dosageDefault: "500 mg" },
  { nomCommercial: "Topalgic LP", dci: "Tramadol", atc: "N02AX02", formeGalenique: "comprimé LP", dosageDefault: "100 mg" },
  { nomCommercial: "Skenan LP", dci: "Sulfate de morphine", atc: "N02AA01", formeGalenique: "gélule LP", dosageDefault: "30 mg" },
  { nomCommercial: "Oxycontin LP", dci: "Oxycodone", atc: "N02AA05", formeGalenique: "comprimé LP", dosageDefault: "10 mg" },
  { nomCommercial: "Durogesic", dci: "Fentanyl", atc: "N02AB03", formeGalenique: "patch transdermique", dosageDefault: "25 µg/h" },
  // Anticoagulants
  { nomCommercial: "Lovenox", dci: "Énoxaparine sodique", atc: "B01AB05", formeGalenique: "solution injectable SC", dosageDefault: "4000 UI" },
  { nomCommercial: "Innohep", dci: "Tinzaparine sodique", atc: "B01AB10", formeGalenique: "solution injectable SC", dosageDefault: "10000 UI" },
  { nomCommercial: "Eliquis", dci: "Apixaban", atc: "B01AF02", formeGalenique: "comprimé pelliculé", dosageDefault: "5 mg" },
  { nomCommercial: "Xarelto", dci: "Rivaroxaban", atc: "B01AF01", formeGalenique: "comprimé pelliculé", dosageDefault: "20 mg" },
  { nomCommercial: "Pradaxa", dci: "Dabigatran", atc: "B01AE07", formeGalenique: "gélule", dosageDefault: "150 mg" },
  { nomCommercial: "Coumadine", dci: "Warfarine", atc: "B01AA03", formeGalenique: "comprimé sécable", dosageDefault: "5 mg" },
  // Diurétiques
  { nomCommercial: "Lasilix", dci: "Furosémide", atc: "C03CA01", formeGalenique: "comprimé", dosageDefault: "40 mg" },
  { nomCommercial: "Aldactone", dci: "Spironolactone", atc: "C03DA01", formeGalenique: "comprimé pelliculé", dosageDefault: "75 mg" },
  // Pneumo / BPCO / asthme
  { nomCommercial: "Bricanyl Turbuhaler", dci: "Terbutaline", atc: "R03AC03", formeGalenique: "inhalation poudre", dosageDefault: "500 µg" },
  { nomCommercial: "Ventoline", dci: "Salbutamol", atc: "R03AC02", formeGalenique: "aérosol doseur", dosageDefault: "100 µg/dose" },
  { nomCommercial: "Pulmicort Turbuhaler", dci: "Budésonide", atc: "R03BA02", formeGalenique: "inhalation poudre", dosageDefault: "400 µg" },
  { nomCommercial: "Symbicort", dci: "Formotérol/Budésonide", atc: "R03AK07", formeGalenique: "inhalation poudre", dosageDefault: "200/6 µg" },
  { nomCommercial: "Spiriva Respimat", dci: "Tiotropium", atc: "R03BB04", formeGalenique: "solution inhalation", dosageDefault: "2,5 µg/dose" },
  { nomCommercial: "Atrovent", dci: "Ipratropium", atc: "R03BB01", formeGalenique: "aérosol doseur", dosageDefault: "20 µg/dose" },
  { nomCommercial: "Seretide Diskus", dci: "Salmétérol/Fluticasone", atc: "R03AK06", formeGalenique: "inhalation poudre", dosageDefault: "50/500 µg" },
  // Antibiotiques
  { nomCommercial: "Augmentin", dci: "Amoxicilline/Acide clavulanique", atc: "J01CR02", formeGalenique: "comprimé pelliculé", dosageDefault: "1 g/125 mg" },
  { nomCommercial: "Clamoxyl", dci: "Amoxicilline", atc: "J01CA04", formeGalenique: "gélule", dosageDefault: "500 mg" },
  { nomCommercial: "Pyostacine", dci: "Pristinamycine", atc: "J01FG01", formeGalenique: "comprimé pelliculé", dosageDefault: "500 mg" },
  { nomCommercial: "Tavanic", dci: "Lévofloxacine", atc: "J01MA12", formeGalenique: "comprimé pelliculé", dosageDefault: "500 mg" },
  { nomCommercial: "Bactrim Forte", dci: "Sulfaméthoxazole/Triméthoprime", atc: "J01EE01", formeGalenique: "comprimé", dosageDefault: "800/160 mg" },
  { nomCommercial: "Flagyl", dci: "Métronidazole", atc: "P01AB01", formeGalenique: "comprimé pelliculé", dosageDefault: "500 mg" },
  // Gastro / digestif
  { nomCommercial: "Inexium", dci: "Ésoméprazole", atc: "A02BC05", formeGalenique: "comprimé gastro-résistant", dosageDefault: "40 mg" },
  { nomCommercial: "Mopral", dci: "Oméprazole", atc: "A02BC01", formeGalenique: "gélule gastro-résistante", dosageDefault: "20 mg" },
  { nomCommercial: "Pantozol", dci: "Pantoprazole", atc: "A02BC02", formeGalenique: "comprimé gastro-résistant", dosageDefault: "40 mg" },
  { nomCommercial: "Smecta", dci: "Diosmectite", atc: "A07BC05", formeGalenique: "poudre suspension orale", dosageDefault: "3 g" },
  { nomCommercial: "Imodium", dci: "Lopéramide", atc: "A07DA03", formeGalenique: "gélule", dosageDefault: "2 mg" },
  { nomCommercial: "Spasfon", dci: "Phloroglucinol", atc: "A03AX12", formeGalenique: "comprimé", dosageDefault: "80 mg" },
  { nomCommercial: "Forlax", dci: "Macrogol 4000", atc: "A06AD15", formeGalenique: "poudre", dosageDefault: "10 g" },
  // Cardio / antihypertenseurs
  { nomCommercial: "Coversyl", dci: "Périndopril", atc: "C09AA04", formeGalenique: "comprimé pelliculé", dosageDefault: "5 mg" },
  { nomCommercial: "Amlor", dci: "Amlodipine", atc: "C08CA01", formeGalenique: "gélule", dosageDefault: "5 mg" },
  { nomCommercial: "Loxen LP", dci: "Nicardipine", atc: "C08CA04", formeGalenique: "gélule LP", dosageDefault: "50 mg" },
  { nomCommercial: "Kardégic", dci: "Acétylsalicylate de lysine", atc: "B01AC06", formeGalenique: "poudre suspension", dosageDefault: "75 mg" },
  { nomCommercial: "Plavix", dci: "Clopidogrel", atc: "B01AC04", formeGalenique: "comprimé pelliculé", dosageDefault: "75 mg" },
  // Endocrino
  { nomCommercial: "Levothyrox", dci: "Lévothyroxine sodique", atc: "H03AA01", formeGalenique: "comprimé sécable", dosageDefault: "75 µg" },
  { nomCommercial: "Glucophage", dci: "Metformine", atc: "A10BA02", formeGalenique: "comprimé pelliculé", dosageDefault: "1000 mg" },
  { nomCommercial: "Diamicron LM", dci: "Gliclazide", atc: "A10BB09", formeGalenique: "comprimé LM", dosageDefault: "30 mg" },
  { nomCommercial: "Lantus SoloStar", dci: "Insuline glargine", atc: "A10AE04", formeGalenique: "stylo prérempli", dosageDefault: "100 UI/mL" },
  { nomCommercial: "NovoRapid FlexPen", dci: "Insuline aspart", atc: "A10AB05", formeGalenique: "stylo prérempli", dosageDefault: "100 UI/mL" },
  // Neuro / psy
  { nomCommercial: "Zoloft", dci: "Sertraline", atc: "N06AB06", formeGalenique: "comprimé pelliculé", dosageDefault: "50 mg" },
  { nomCommercial: "Lexomil", dci: "Bromazépam", atc: "N05BA08", formeGalenique: "comprimé sécable", dosageDefault: "6 mg" },
  { nomCommercial: "Xanax", dci: "Alprazolam", atc: "N05BA12", formeGalenique: "comprimé", dosageDefault: "0,25 mg" },
  { nomCommercial: "Stilnox", dci: "Zolpidem", atc: "N05CF02", formeGalenique: "comprimé pelliculé", dosageDefault: "10 mg" },
  { nomCommercial: "Imovane", dci: "Zopiclone", atc: "N05CF01", formeGalenique: "comprimé pelliculé", dosageDefault: "7,5 mg" },
  // Oncologie / antiémétique
  { nomCommercial: "Zophren", dci: "Ondansétron", atc: "A04AA01", formeGalenique: "comprimé orodispersible", dosageDefault: "8 mg" },
  { nomCommercial: "Primperan", dci: "Métoclopramide", atc: "A03FA01", formeGalenique: "comprimé", dosageDefault: "10 mg" },
];

const ETABLISSEMENTS: Array<{
  key: "psad" | "chu";
  type: string;
  raisonSociale: string;
  adresse: string;
  ville: string;
  codePostal: string;
  finess: string;
  numAm: string;
  telephone: string;
}> = [
  {
    key: "psad",
    type: "PSAD",
    raisonSociale: "PSAD Démo Picardie",
    adresse: "12 rue de l'Exemple",
    ville: "Amiens",
    codePostal: "80000",
    finess: "800012345",
    numAm: "8000123456",
    telephone: "0353010001",
  },
  {
    key: "chu",
    type: "hopital",
    raisonSociale: "Hôpital Démo Picardie",
    adresse: "10 avenue de l'Exemple",
    ville: "Amiens",
    codePostal: "80054",
    finess: "800999001",
    numAm: "8009990010",
    telephone: "0353010100",
  },
];

// Les ids sont STABLES d'un reseed à l'autre : les URLs de fiches, liens de
// conversations et signets restent valides après une réinitialisation.
const USERS: Array<{
  id: string;
  role: string;
  civilite: string;
  nom: string;
  prenom: string;
  email: string;
  telephone?: string;
  rppsFictif?: string;
  adeliFictif?: string;
  specialite?: string;
  adresse?: string;
  ville?: string;
  codePostal?: string;
  etablissement: "psad" | "chu";
  // pour role=secretaire : nom du médecin de rattachement
  secretaireDeNom?: string;
}> = [
  { id: "user-lefevre", role: "medecin", civilite: "Dr.", nom: "Lefèvre", prenom: "Marie", email: "marie.lefevre@medic-demo.fr", telephone: "0353010101", rppsFictif: "10001234567", specialite: "Médecine générale", adresse: "Cabinet médical — 23 place de l'Exemple", ville: "Amiens", codePostal: "80000", etablissement: "chu" },
  { id: "user-petit", role: "medecin", civilite: "Dr.", nom: "Petit", prenom: "Hugo", email: "hugo.petit@medic-demo.fr", telephone: "0353010102", rppsFictif: "10001234568", specialite: "Pneumologie", adresse: "Hôpital Démo Picardie — Service de pneumologie, 10 avenue de l'Exemple", ville: "Amiens", codePostal: "80054", etablissement: "chu" },
  { id: "user-dubois", role: "ide", civilite: "Mme", nom: "Dubois", prenom: "Sophie", email: "sophie.dubois@medic-demo.fr", telephone: "0353010010", adeliFictif: "807701111", etablissement: "psad" },
  { id: "user-roux", role: "ide", civilite: "Mme", nom: "Roux", prenom: "Camille", email: "camille.roux@medic-demo.fr", telephone: "0353010011", adeliFictif: "807702222", etablissement: "psad" },
  { id: "user-garcia", role: "psad_admin", civilite: "M.", nom: "Garcia", prenom: "Jean-Luc", email: "jl.garcia@medic-demo.fr", telephone: "0353010099", etablissement: "psad" },
  { id: "user-marchand", role: "secretaire", civilite: "Mme", nom: "Marchand", prenom: "Nathalie", email: "nathalie.marchand@medic-demo.fr", telephone: "0353010103", etablissement: "chu", secretaireDeNom: "Lefèvre" },
  { id: "user-benali", role: "secretaire", civilite: "M.", nom: "Benali", prenom: "Karim", email: "karim.benali@medic-demo.fr", telephone: "0353010104", etablissement: "chu", secretaireDeNom: "Petit" },
];

// Patients nommés (utilisés pour les scénarios démo précis : PERFADOM, etc.)
const NAMED_PATIENTS: Array<{
  id: string;
  civilite: string;
  nom: string;
  prenom: string;
  dateNaissance: string;
  poidsKg?: number;
  ville: string;
  codePostal: string;
  // nom du médecin traitant (résolu vers son id au seed)
  medecinTraitant: string;
}> = [
  { id: "pat-kerval", civilite: "M.", nom: "KERVAL", prenom: "Paul", dateNaissance: "1955-06-20", poidsKg: 78, ville: "Amiens", codePostal: "80000", medecinTraitant: "Lefèvre" },
  { id: "pat-bernard", civilite: "Mme", nom: "BERNARD", prenom: "Hélène", dateNaissance: "1948-11-04", poidsKg: 62, ville: "Abbeville", codePostal: "80100", medecinTraitant: "Petit" },
  { id: "pat-moreau", civilite: "M.", nom: "MOREAU", prenom: "Lucien", dateNaissance: "1942-07-18", poidsKg: 71, ville: "Amiens", codePostal: "80000", medecinTraitant: "Lefèvre" },
  { id: "pat-martin", civilite: "Mlle", nom: "MARTIN", prenom: "Léa", dateNaissance: "2018-04-22", poidsKg: 28, ville: "Amiens", codePostal: "80000", medecinTraitant: "Lefèvre" },
];

// --- Seed ---

async function main() {
  console.log("🧹 Reset des tables...");
  await prisma.auditLog.deleteMany();
  await prisma.visit.deleteMany();
  await prisma.ordonnanceItem.deleteMany();
  await prisma.ordonnance.deleteMany();
  await prisma.constante.deleteMany();
  await prisma.commentaire.deleteMany();
  await prisma.suiviRdv.deleteMany();
  await prisma.medication.deleteMany();
  await prisma.machine.deleteMany();
  await prisma.user.deleteMany();
  await prisma.etablissement.deleteMany();
  await prisma.patient.deleteMany();

  // --- Établissements ---
  console.log("🏥 Seed établissements...");
  const etabs: Record<string, { id: string }> = {};
  for (const e of ETABLISSEMENTS) {
    const created = await prisma.etablissement.create({
      data: {
        id: `etab-${e.key}`,
        type: e.type,
        raisonSociale: e.raisonSociale,
        adresse: e.adresse,
        ville: e.ville,
        codePostal: e.codePostal,
        finess: e.finess,
        numAm: e.numAm,
        telephone: e.telephone,
      },
    });
    etabs[e.key] = created;
  }

  // --- Users (rattachés aux établissements) ---
  console.log("👥 Seed users...");
  const usersBase = await Promise.all(
    USERS.filter((u) => u.role !== "secretaire").map((u) =>
      prisma.user.create({
        data: {
          id: u.id,
          role: u.role,
          civilite: u.civilite,
          nom: u.nom,
          prenom: u.prenom,
          email: u.email,
          telephone: u.telephone,
          rppsFictif: u.rppsFictif,
          adeliFictif: u.adeliFictif,
          specialite: u.specialite,
          adresse: u.adresse,
          ville: u.ville,
          codePostal: u.codePostal,
          signaturePubKeyFake:
            u.role === "medecin" ? `fake-pubkey-${u.nom.toLowerCase()}` : null,
          etablissementId: etabs[u.etablissement].id,
        },
      })
    )
  );
  const medecins = usersBase.filter((u) => u.role === "medecin");
  const ides = usersBase.filter((u) => u.role === "ide");

  // Secrétaires : créées après les médecins pour pouvoir les rattacher.
  const secretaires = await Promise.all(
    USERS.filter((u) => u.role === "secretaire").map((u) =>
      prisma.user.create({
        data: {
          id: u.id,
          role: u.role,
          civilite: u.civilite,
          nom: u.nom,
          prenom: u.prenom,
          email: u.email,
          telephone: u.telephone,
          etablissementId: etabs[u.etablissement].id,
          secretaireDeId: medecins.find((m) => m.nom === u.secretaireDeNom)?.id,
        },
      })
    )
  );
  const users = [...usersBase, ...secretaires];

  // --- Patients nommés (scénarios démo précis) ---
  console.log("🧑 Seed patients nommés...");
  const namedPatientsCreated = await Promise.all(
    NAMED_PATIENTS.map((p) =>
      prisma.patient.create({
        data: {
          id: p.id,
          civilite: p.civilite,
          nom: p.nom,
          prenom: p.prenom,
          dateNaissance: new Date(p.dateNaissance),
          numeroSecuFictif: `${p.civilite === "Mme" ? "2" : "1"}${faker.string.numeric(12)}`,
          telephoneMobile: `06${faker.string.numeric(8)}`,
          adresse: faker.location.streetAddress(),
          ville: p.ville,
          codePostal: p.codePostal,
          poidsKg: p.poidsKg,
          tailleCm: faker.number.int({ min: 155, max: 190 }),
          medecinTraitantId: medecins.find((m) => m.nom === p.medecinTraitant)?.id,
        },
      })
    )
  );
  const namedByNom = Object.fromEntries(
    namedPatientsCreated.map((p) => [p.nom, p]),
  );

  // --- Patients fictifs Faker ---
  console.log("🧑 Seed 50 patients fictifs...");
  faker.seed(42);
  const civilites = ["M.", "Mme"];
  const groupes = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
  const patientsCreated = await Promise.all(
    Array.from({ length: 50 }).map(() => {
      const civilite = faker.helpers.arrayElement(civilites);
      const sexe = civilite === "Mme" ? "female" : "male";
      const prenom = faker.person.firstName(sexe);
      const nom = faker.person.lastName();
      const dateNaissance = faker.date.birthdate({ min: 35, max: 95, mode: "age" });
      return prisma.patient.create({
        data: {
          civilite,
          nom,
          prenom,
          dateNaissance,
          numeroSecuFictif: `${civilite === "Mme" ? "2" : "1"}${faker.string.numeric(12)}`,
          telephoneMobile: `06${faker.string.numeric(8)}`,
          telephoneFixe: faker.helpers.maybe(() => `03${faker.string.numeric(8)}`, { probability: 0.4 }) ?? null,
          email: faker.helpers.maybe(() => faker.internet.email({ firstName: prenom, lastName: nom }).toLowerCase(), { probability: 0.6 }) ?? null,
          adresse: faker.location.streetAddress(),
          ville: faker.helpers.arrayElement(["Amiens", "Abbeville", "Saint-Quentin", "Beauvais", "Compiègne", "Soissons", "Laon"]),
          codePostal: faker.helpers.arrayElement(["80000", "80100", "02100", "60000", "60200", "02200", "02000"]),
          groupeSanguin: faker.helpers.maybe(() => faker.helpers.arrayElement(groupes), { probability: 0.5 }) ?? null,
          poidsKg: parseFloat(faker.number.float({ min: 45, max: 120, fractionDigits: 1 }).toFixed(1)),
          tailleCm: faker.number.int({ min: 150, max: 195 }),
          medecinTraitantId: faker.helpers.arrayElement(medecins).id,
        },
      });
    })
  );

  // --- Machines ---
  // Stock calibré : consommables (diffuseurs, tubulures) → bcp ; durables
  // (CPAP, pompes, cathéters) → moins.
  console.log("🛠️  Seed machines...");
  const machinesCreated = await Promise.all(
    MACHINES.map((m) => {
      const isConsommable = m.modele.startsWith("Diffuseur");
      const stock = isConsommable
        ? faker.number.int({ min: 80, max: 250 })
        : faker.number.int({ min: 0, max: 40 });
      return prisma.machine.create({ data: { ...m, stock } });
    })
  );

  // --- Medications ---
  console.log("💊 Seed médicaments...");
  const medsCreated = await Promise.all(
    MEDICATIONS.map((m, i) =>
      prisma.medication.create({
        data: { ...m, cipFictif: `34009${faker.string.numeric(7)}${i}` },
      })
    )
  );

  // --- Ordonnances historiques ---
  console.log("📄 Seed 30 ordonnances historiques...");
  const STATUSES: Array<{ status: string; weight: number }> = [
    { status: "signed", weight: 20 },
    { status: "draft", weight: 7 },
    { status: "pending_signature", weight: 2 },
    { status: "rejected", weight: 1 },
  ];
  const weighted = STATUSES.flatMap((s) => Array(s.weight).fill(s.status));

  for (let i = 0; i < 30; i++) {
    const patient = faker.helpers.arrayElement(patientsCreated);
    const demandeur = faker.helpers.arrayElement([...medecins, ...ides]);
    const status = faker.helpers.arrayElement(weighted);
    const isSigned = status === "signed";
    const signer = isSigned ? faker.helpers.arrayElement(medecins) : null;
    const createdAt = faker.date.past({ years: 0.5 });
    const signedAt = isSigned ? faker.date.between({ from: createdAt, to: new Date() }) : null;

    const itemsCount = faker.number.int({ min: 1, max: 3 });
    const items: Array<{
      type: string;
      machineId?: string;
      medicationId?: string;
      quantite: number;
      dureeJours?: number;
      posologie?: string;
    }> = [];
    for (let j = 0; j < itemsCount; j++) {
      const isMachine = faker.datatype.boolean({ probability: 0.45 });
      if (isMachine) {
        const machine = faker.helpers.arrayElement(machinesCreated);
        items.push({
          type: "machine",
          machineId: machine.id,
          quantite: 1,
          dureeJours: faker.helpers.arrayElement([30, 90, 180, 365]),
        });
      } else {
        const med = faker.helpers.arrayElement(medsCreated);
        items.push({
          type: "medication",
          medicationId: med.id,
          quantite: faker.number.int({ min: 1, max: 3 }),
          dureeJours: faker.helpers.arrayElement([7, 14, 30, 90]),
          posologie: faker.helpers.arrayElement([
            "1 cp matin et soir",
            "2 cp matin",
            "1 cp 3 fois par jour",
            "1 inhalation 2 fois par jour",
            "1 patch tous les 3 jours",
            "selon protocole",
          ]),
        });
      }
    }

    await prisma.ordonnance.create({
      data: {
        patientId: patient.id,
        demandeurId: demandeur.id,
        signerId: signer?.id,
        status,
        motif: faker.helpers.arrayElement([
          "Renouvellement traitement chronique",
          "Installation matériel à domicile",
          "Suivi BPCO",
          "Suivi insuffisance cardiaque",
          "Apnée du sommeil — initiation",
          "Oxygénothérapie de longue durée",
          "Antalgie post-opératoire",
        ]),
        createdAt,
        signedAt,
        items: { create: items },
      },
    });
  }

  // --- Ordonnance en attente de signature (scénario démo "relance") ---
  // Demandée par l'IDE Sophie, à signer par le Dr Lefèvre : sert au tool
  // relancer_signataire (l'IDE relance le médecin par e-mail).
  console.log("✉️  Seed ordonnance en attente de signature (démo relance)...");
  const sophieUser = ides.find((u) => u.nom === "Dubois") ?? ides[0];
  const camilleUser = ides.find((u) => u.nom === "Roux") ?? ides[1] ?? ides[0];
  const drLefevre = medecins.find((u) => u.nom === "Lefèvre") ?? medecins[0];
  const cpapMachine =
    machinesCreated.find((m) => m.modele === "AirSense 11") ??
    machinesCreated.find((m) => m.type === "CPAP");
  await prisma.ordonnance.create({
    data: {
      id: "ord-pending-moreau",
      patientId: namedByNom["MOREAU"].id,
      demandeurId: sophieUser.id,
      signerId: drLefevre.id,
      status: "pending_signature",
      motif: "Initiation PPC — apnée du sommeil sévère (IAH 42)",
      createdAt: new Date(),
      items: cpapMachine
        ? { create: [{ type: "machine", machineId: cpapMachine.id, quantite: 1, dureeJours: 365 }] }
        : undefined,
    },
  });

  // --- Tournées IDE du jour (visites à domicile) ---
  console.log("🚗 Seed tournées IDE...");
  function todayAt(h: number, m: number): Date {
    const d = new Date();
    d.setHours(h, m, 0, 0);
    return d;
  }
  // Patients fictifs supplémentaires pour étoffer les tournées
  const extraSophie = patientsCreated.slice(0, 1);
  const extraCamille = patientsCreated.slice(1, 4);

  type VisitSeed = {
    patientId: string;
    ideId: string;
    heure: [number, number];
    motif: string;
    status?: "planned" | "done";
  };
  const visitSeeds: VisitSeed[] = [
    // Tournée de Sophie Dubois — la 1re visite est déjà effectuée
    { patientId: namedByNom["KERVAL"].id, ideId: sophieUser.id, heure: [8, 30], motif: "Réfection pansement + contrôle perfusion sous-cutanée", status: "done" },
    { patientId: namedByNom["MOREAU"].id, ideId: sophieUser.id, heure: [9, 45], motif: "Changement de tubulure et de masque CPAP" },
    { patientId: namedByNom["BERNARD"].id, ideId: sophieUser.id, heure: [11, 0], motif: "Contrôle oxygénothérapie longue durée (débit + saturation)" },
    ...(extraSophie[0] ? [{ patientId: extraSophie[0].id, ideId: sophieUser.id, heure: [14, 0] as [number, number], motif: "Surveillance glycémie + injection d'insuline" }] : []),
    { patientId: namedByNom["MARTIN"].id, ideId: sophieUser.id, heure: [15, 30], motif: "Soins pédiatriques à domicile" },
    // Tournée de Camille Roux
    ...extraCamille.map((p, i) => ({
      patientId: p.id,
      ideId: camilleUser.id,
      heure: [9 + i * 2, 0] as [number, number],
      motif: faker.helpers.arrayElement([
        "Changement de cathéter et pansement",
        "Contrôle pompe à nutrition entérale",
        "Prélèvement sanguin à domicile",
        "Administration d'antibiothérapie IV",
      ]),
    })),
  ];
  await Promise.all(
    visitSeeds.map((v, idx) =>
      prisma.visit.create({
        data: {
          patientId: v.patientId,
          ideId: v.ideId,
          scheduledFor: todayAt(v.heure[0], v.heure[1]),
          orderIndex: idx,
          motif: v.motif,
          status: v.status ?? "planned",
          completedAt: v.status === "done" ? todayAt(v.heure[0], v.heure[1] + 20) : null,
        },
      })
    )
  );

  // --- Constantes vitales (historique de suivi) ---
  console.log("🩺 Seed constantes vitales...");
  const daysAgo = (n: number, h = 9, m = 0): Date => {
    const d = new Date();
    d.setDate(d.getDate() - n);
    d.setHours(h, m, 0, 0);
    return d;
  };
  const drPetit = medecins.find((u) => u.nom === "Petit") ?? medecins[0];
  const moreau = namedByNom["MOREAU"];
  const bernard = namedByNom["BERNARD"];
  const kerval = namedByNom["KERVAL"];
  const martin = namedByNom["MARTIN"];

  // Patients nommés : séries cohérentes avec leur scénario clinique.
  await prisma.constante.createMany({
    data: [
      // MOREAU — initiation PPC : SpO2 et tension s'améliorent
      { patientId: moreau.id, mesureParId: sophieUser.id, mesureLe: daysAgo(56), poidsKg: 71.4, tailleCm: 172, temperatureC: 36.8, tensionSystolique: 152, tensionDiastolique: 88, frequenceCardiaque: 78, spo2: 92, note: "Bilan d'inclusion avant mise sous PPC." },
      { patientId: moreau.id, mesureParId: sophieUser.id, mesureLe: daysAgo(42), poidsKg: 71.2, temperatureC: 36.6, tensionSystolique: 149, tensionDiastolique: 87, frequenceCardiaque: 76, spo2: 93 },
      { patientId: moreau.id, mesureParId: drLefevre.id, mesureLe: daysAgo(28), poidsKg: 71.0, temperatureC: 36.7, tensionSystolique: 146, tensionDiastolique: 85, frequenceCardiaque: 74, spo2: 94, note: "Consultation de suivi — bonne observance rapportée." },
      { patientId: moreau.id, mesureParId: sophieUser.id, mesureLe: daysAgo(14), poidsKg: 70.8, temperatureC: 36.5, tensionSystolique: 144, tensionDiastolique: 84, frequenceCardiaque: 72, spo2: 95, note: "Fuites masque en baisse après changement de taille." },
      { patientId: moreau.id, mesureParId: sophieUser.id, mesureLe: daysAgo(2, 9, 45), poidsKg: 70.6, temperatureC: 36.6, tensionSystolique: 141, tensionDiastolique: 83, frequenceCardiaque: 70, spo2: 95 },
      // BERNARD — O2 longue durée (BPCO) : SpO2 basse, épisode d'encombrement résolu
      { patientId: bernard.id, mesureParId: sophieUser.id, mesureLe: daysAgo(45), poidsKg: 62.0, tailleCm: 158, temperatureC: 36.9, tensionSystolique: 138, tensionDiastolique: 82, frequenceCardiaque: 84, spo2: 90, note: "O2 1,5 L/min — saturation cible 88-92 %." },
      { patientId: bernard.id, mesureParId: sophieUser.id, mesureLe: daysAgo(30), poidsKg: 61.8, temperatureC: 36.8, tensionSystolique: 136, tensionDiastolique: 80, frequenceCardiaque: 82, spo2: 91 },
      { patientId: bernard.id, mesureParId: sophieUser.id, mesureLe: daysAgo(14), poidsKg: 61.6, temperatureC: 37.9, tensionSystolique: 140, tensionDiastolique: 84, frequenceCardiaque: 88, spo2: 88, note: "Encombrement bronchique fébrile — médecin traitant prévenu." },
      { patientId: bernard.id, mesureParId: sophieUser.id, mesureLe: daysAgo(7), poidsKg: 61.5, temperatureC: 37.1, tensionSystolique: 137, tensionDiastolique: 82, frequenceCardiaque: 84, spo2: 90, note: "Nette amélioration sous kiné respiratoire." },
      { patientId: bernard.id, mesureParId: sophieUser.id, mesureLe: daysAgo(1, 11), poidsKg: 61.4, temperatureC: 36.7, tensionSystolique: 135, tensionDiastolique: 80, frequenceCardiaque: 82, spo2: 91 },
      // KERVAL — antibiothérapie IV : fièvre qui régresse
      { patientId: kerval.id, mesureParId: sophieUser.id, mesureLe: daysAgo(10), poidsKg: 78.2, temperatureC: 38.4, tensionSystolique: 128, tensionDiastolique: 76, frequenceCardiaque: 92, spo2: 96, note: "Fièvre — début d'antibiothérapie IV." },
      { patientId: kerval.id, mesureParId: sophieUser.id, mesureLe: daysAgo(7), poidsKg: 78.0, temperatureC: 37.6, tensionSystolique: 130, tensionDiastolique: 78, frequenceCardiaque: 84, spo2: 97 },
      { patientId: kerval.id, mesureParId: sophieUser.id, mesureLe: daysAgo(5), temperatureC: 37.2, tensionSystolique: 129, tensionDiastolique: 77, frequenceCardiaque: 80, spo2: 97 },
      { patientId: kerval.id, mesureParId: sophieUser.id, mesureLe: daysAgo(3), temperatureC: 36.9, tensionSystolique: 131, tensionDiastolique: 78, frequenceCardiaque: 76, spo2: 98, note: "Apyrétique depuis 48 h." },
      { patientId: kerval.id, mesureParId: sophieUser.id, mesureLe: daysAgo(0, 8, 50), poidsKg: 77.8, temperatureC: 36.8, tensionSystolique: 130, tensionDiastolique: 78, frequenceCardiaque: 74, spo2: 98 },
      // MARTIN Léa — pédiatrie
      { patientId: martin.id, mesureParId: sophieUser.id, mesureLe: daysAgo(21), poidsKg: 28.2, tailleCm: 128, temperatureC: 36.8, frequenceCardiaque: 96, spo2: 98 },
      { patientId: martin.id, mesureParId: sophieUser.id, mesureLe: daysAgo(7), poidsKg: 28.4, temperatureC: 37.0, frequenceCardiaque: 92, spo2: 99, note: "Enfant en forme, soins bien tolérés." },
    ],
  });

  // Patients fictifs : 0 à 3 mesures récentes chacun
  const constantesFaker = patientsCreated.flatMap((p) => {
    const n = faker.helpers.arrayElement([0, 0, 0, 0, 1, 1, 1, 2, 2, 3]);
    return Array.from({ length: n }).map((_, i) => {
      const sys = faker.number.int({ min: 108, max: 168 });
      return {
        patientId: p.id,
        mesureParId: faker.helpers.arrayElement(ides).id,
        mesureLe: faker.date.recent({ days: 90 }),
        poidsKg: p.poidsKg != null ? parseFloat((p.poidsKg + faker.number.float({ min: -1.5, max: 1.5, fractionDigits: 1 })).toFixed(1)) : undefined,
        tailleCm: i === 0 && p.tailleCm != null ? p.tailleCm : undefined,
        temperatureC: parseFloat(faker.number.float({ min: 36.2, max: 37.6, fractionDigits: 1 }).toFixed(1)),
        tensionSystolique: sys,
        tensionDiastolique: faker.number.int({ min: 62, max: Math.min(sys - 30, 96) }),
        frequenceCardiaque: faker.number.int({ min: 56, max: 92 }),
        spo2: faker.helpers.maybe(() => faker.number.int({ min: 93, max: 99 }), { probability: 0.6 }),
      };
    });
  });
  await prisma.constante.createMany({ data: constantesFaker });

  // --- Commentaires patients ---
  console.log("💬 Seed commentaires patients...");
  await prisma.commentaire.createMany({
    data: [
      { patientId: moreau.id, auteurId: sophieUser.id, createdAt: daysAgo(10, 10), texte: "Patient autonome sur l'entretien du circuit PPC. Épouse informée des consignes de nettoyage hebdomadaire." },
      { patientId: moreau.id, auteurId: sophieUser.id, createdAt: daysAgo(3, 10), texte: "Masque nasal AirFit N20 taille M mieux toléré que le facial. Fuites nocturnes en nette baisse d'après le relevé machine." },
      { patientId: moreau.id, auteurId: drLefevre.id, createdAt: daysAgo(1, 18), texte: "Ordonnance PPC en attente de signature — vérifier l'IAH résiduel au prochain relevé avant renouvellement." },
      { patientId: bernard.id, auteurId: sophieUser.id, createdAt: daysAgo(7, 12), texte: "Encombrement bronchique en amélioration. Poursuite de la kiné respiratoire 2×/semaine." },
      { patientId: bernard.id, auteurId: drPetit.id, createdAt: daysAgo(5, 9), texte: "Prévoir gaz du sang de contrôle à la prochaine consultation. Ne pas modifier le débit d'O₂ sans avis." },
      { patientId: kerval.id, auteurId: sophieUser.id, createdAt: daysAgo(3, 9), texte: "Apyrétique depuis 48 h sous Tavanic. Point de ponction propre, pansement refait ce matin." },
      { patientId: kerval.id, auteurId: drLefevre.id, createdAt: daysAgo(2, 17), texte: "Fin d'antibiothérapie prévue à J14. Bilan biologique de contrôle prescrit à J10." },
      { patientId: martin.id, auteurId: sophieUser.id, createdAt: daysAgo(7, 16), texte: "Enfant coopérante, maman présente pendant les soins. RAS." },
    ],
  });

  // --- Ordonnance PERFADOM signée (démo formulaire S3327) ---
  // Cohérente avec le scénario KERVAL : antibiothérapie IV à domicile.
  console.log("💉 Seed ordonnance PERFADOM (KERVAL)...");
  const perfadomMeta = {
    initiation: true,
    destinataires: ["patient", "pharmacien_ville", "prestataire", "ide_liberal"],
    patient: { poidsKg: 78, enALD: false },
    produits: [
      {
        denomination:
          "Lévofloxacine (Tavanic) 500 mg — 1 perfusion IV de 60 min par jour, dans 100 ml de NaCl 0,9 %",
        voieAbord: "v_peripherique",
        modeAdmin: "gravite",
        dureeAdminHeures: 1,
        dureeAdminMinutes: 0,
        nbPerfusionsTotal: 14,
        frequenceParJour: 1,
        dateDebutCure: daysAgo(10).toISOString().slice(0, 10),
        dureeCureJours: 14,
        entretienIntercure: "aucun",
        perfuserSeul: true,
      },
    ],
    curePerfNpad: { beneficie26Semaines: false, cureEnCours: false },
    prescripteur: {
      civilite: "Dr.",
      nom: drLefevre.nom,
      prenom: drLefevre.prenom,
      rpps: drLefevre.rppsFictif,
      telephone: drLefevre.telephone,
    },
    etablissement: {
      raisonSociale: "Hôpital Démo Picardie",
      adresse: "10 avenue de l'Exemple",
      ville: "Amiens",
      codePostal: "80054",
      finess: "800999001",
      numAm: "8009990010",
    },
  };
  await prisma.ordonnance.create({
    data: {
      id: "ord-perfadom-kerval",
      patientId: kerval.id,
      demandeurId: drLefevre.id,
      signerId: drLefevre.id,
      status: "signed",
      type: "perfadom",
      motif: "Antibiothérapie IV à domicile — infection urinaire fébrile",
      metadataJson: JSON.stringify(perfadomMeta),
      createdAt: daysAgo(10, 17),
      signedAt: daysAgo(10, 18),
    },
  });

  // --- RDV de suivi (calendrier du dossier patient) ---
  console.log("📅 Seed RDV de suivi...");
  const inDays = (n: number, h = 10): Date => daysAgo(-n, h);
  await prisma.suiviRdv.createMany({
    data: [
      // MOREAU — un RDV en retard (déclenche l'alerte) + un à venir
      { patientId: moreau.id, assigneId: sophieUser.id, motif: "Contrôle observance PPC (relevé machine)", dueAt: daysAgo(3, 10) },
      { patientId: moreau.id, assigneId: drLefevre.id, motif: "Consultation de suivi — renouvellement PPC", dueAt: inDays(12) },
      // BERNARD — un RDV cette semaine + un plus lointain
      { patientId: bernard.id, assigneId: sophieUser.id, motif: "Contrôle oxygénothérapie (débit + saturation)", dueAt: inDays(2, 11) },
      { patientId: bernard.id, assigneId: drPetit.id, motif: "Gaz du sang de contrôle", dueAt: inDays(21) },
      // KERVAL — fin de protocole antibiothérapie
      { patientId: kerval.id, assigneId: drLefevre.id, motif: "Bilan biologique J10 (fin d'antibiothérapie)", dueAt: inDays(3, 9) },
      { patientId: kerval.id, assigneId: sophieUser.id, motif: "Retrait du cathéter + pansement final", dueAt: inDays(8) },
      // MARTIN
      { patientId: martin.id, assigneId: sophieUser.id, motif: "Visite de suivi pédiatrique", dueAt: inDays(5, 16) },
      // Un RDV déjà effectué (historique)
      { patientId: moreau.id, assigneId: sophieUser.id, motif: "Installation PPC + éducation du patient", dueAt: daysAgo(28, 14), status: "done", doneAt: daysAgo(28, 15) },
    ],
  });
  const suiviMotifs = [
    "Renouvellement d'ordonnance",
    "Contrôle du matériel à domicile",
    "Visite de suivi infirmier",
    "Consultation de suivi",
    "Bilan biologique de contrôle",
    "Réévaluation du traitement",
  ];
  await prisma.suiviRdv.createMany({
    data: patientsCreated
      .filter(() => faker.datatype.boolean({ probability: 0.4 }))
      .map((p) => ({
        patientId: p.id,
        assigneId: faker.helpers.arrayElement([...ides, ...medecins]).id,
        motif: faker.helpers.arrayElement(suiviMotifs),
        dueAt: faker.date.between({ from: daysAgo(6), to: inDays(45) }),
      })),
  });

  // --- Audit log seed (quelques entrées d'exemple) ---
  console.log("📝 Seed audit log...");
  await prisma.auditLog.createMany({
    data: Array.from({ length: 10 }).map(() => ({
      timestamp: faker.date.past({ years: 0.1 }),
      userId: faker.helpers.arrayElement(users).id,
      role: faker.helpers.arrayElement(["medecin", "ide", "psad_admin"]),
      tool: faker.helpers.arrayElement(["list_patients", "get_patient", "create_ordonnance_draft", "sign_ordonnance"]),
      argsJson: JSON.stringify({ demo: true }),
      resultJson: JSON.stringify({ ok: true }),
      status: "success",
    })),
  });

  // --- Récap ---
  const counts = {
    users: await prisma.user.count(),
    patients: await prisma.patient.count(),
    machines: await prisma.machine.count(),
    medications: await prisma.medication.count(),
    ordonnances: await prisma.ordonnance.count(),
    ordonnanceItems: await prisma.ordonnanceItem.count(),
    visites: await prisma.visit.count(),
    constantes: await prisma.constante.count(),
    commentaires: await prisma.commentaire.count(),
    suiviRdvs: await prisma.suiviRdv.count(),
    auditLogs: await prisma.auditLog.count(),
  };
  console.log("\n✅ Seed terminé :");
  console.table(counts);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
