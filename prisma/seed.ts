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
    telephone: "0353018000",
  },
];

const USERS: Array<{
  role: string;
  civilite: string;
  nom: string;
  prenom: string;
  email: string;
  telephone?: string;
  rppsFictif?: string;
  adeliFictif?: string;
  specialite?: string;
  etablissement: "psad" | "chu";
}> = [
  { role: "medecin", civilite: "Dr.", nom: "Lefèvre", prenom: "Marie", email: "marie.lefevre@medic-demo.fr", telephone: "0353018001", rppsFictif: "10001234567", specialite: "Médecine générale", etablissement: "chu" },
  { role: "medecin", civilite: "Dr.", nom: "Petit", prenom: "Hugo", email: "hugo.petit@medic-demo.fr", telephone: "0353018002", rppsFictif: "10001234568", specialite: "Pneumologie", etablissement: "chu" },
  { role: "ide", civilite: "Mme", nom: "Dubois", prenom: "Sophie", email: "sophie.dubois@medic-demo.fr", telephone: "0353010010", adeliFictif: "807701111", etablissement: "psad" },
  { role: "ide", civilite: "Mme", nom: "Roux", prenom: "Camille", email: "camille.roux@medic-demo.fr", telephone: "0353010011", adeliFictif: "807702222", etablissement: "psad" },
  { role: "psad_admin", civilite: "M.", nom: "Garcia", prenom: "Jean-Luc", email: "jl.garcia@medic-demo.fr", telephone: "0353010099", etablissement: "psad" },
];

// Patients nommés (utilisés pour les scénarios démo précis : PERFADOM, etc.)
const NAMED_PATIENTS: Array<{
  civilite: string;
  nom: string;
  prenom: string;
  dateNaissance: string;
  poidsKg?: number;
  ville: string;
  codePostal: string;
}> = [
  { civilite: "M.", nom: "KERVAL", prenom: "Paul", dateNaissance: "1955-06-20", poidsKg: 78, ville: "Amiens", codePostal: "80000" },
  { civilite: "Mme", nom: "BERNARD", prenom: "Hélène", dateNaissance: "1948-11-04", poidsKg: 62, ville: "Abbeville", codePostal: "80100" },
  { civilite: "M.", nom: "MOREAU", prenom: "Lucien", dateNaissance: "1942-07-18", poidsKg: 71, ville: "Amiens", codePostal: "80000" },
  { civilite: "Mlle", nom: "MARTIN", prenom: "Léa", dateNaissance: "2018-04-22", poidsKg: 28, ville: "Amiens", codePostal: "80000" },
];

// --- Seed ---

async function main() {
  console.log("🧹 Reset des tables...");
  await prisma.auditLog.deleteMany();
  await prisma.visit.deleteMany();
  await prisma.ordonnanceItem.deleteMany();
  await prisma.ordonnance.deleteMany();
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
  const users = await Promise.all(
    USERS.map((u) =>
      prisma.user.create({
        data: {
          role: u.role,
          civilite: u.civilite,
          nom: u.nom,
          prenom: u.prenom,
          email: u.email,
          telephone: u.telephone,
          rppsFictif: u.rppsFictif,
          adeliFictif: u.adeliFictif,
          specialite: u.specialite,
          signaturePubKeyFake:
            u.role === "medecin" ? `fake-pubkey-${u.nom.toLowerCase()}` : null,
          etablissementId: etabs[u.etablissement].id,
        },
      })
    )
  );
  const medecins = users.filter((u) => u.role === "medecin");
  const ides = users.filter((u) => u.role === "ide");

  // --- Patients nommés (scénarios démo précis) ---
  console.log("🧑 Seed patients nommés...");
  const namedPatientsCreated = await Promise.all(
    NAMED_PATIENTS.map((p) =>
      prisma.patient.create({
        data: {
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
