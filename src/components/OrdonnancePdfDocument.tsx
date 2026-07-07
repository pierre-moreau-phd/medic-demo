"use client";

import {
  Document,
  Page,
  StyleSheet,
  Text,
  View,
} from "@react-pdf/renderer";
import {
  DESTINATAIRE_LABEL,
  ENTRETIEN_LABEL,
  MODE_ADMIN_LABEL,
  VOIE_ABORD_LABEL,
  type PerfadomMetadata,
} from "@/lib/perfadom";
import {
  OAH_INDICATION_LABEL,
  OAH_SOURCE_LABEL,
  OAH_TYPE_LABEL,
  type OahMetadata,
} from "@/lib/oah";
import type {
  OrdonnanceItemInfo,
  PrescripteurInfo,
} from "./OrdonnanceClassiqueView";

// -- Styles -----------------------------------------------------------

const styles = StyleSheet.create({
  page: {
    padding: 28,
    fontSize: 9,
    fontFamily: "Helvetica",
    color: "#0f172a",
  },
  header: {
    borderBottom: "1.5pt solid #0f172a",
    paddingBottom: 6,
    marginBottom: 10,
  },
  headerTitle: { fontSize: 13, fontWeight: 700 },
  headerSub: { fontSize: 8, color: "#64748b", marginTop: 2 },
  row: { flexDirection: "row", gap: 6, marginBottom: 6 },
  block: {
    flex: 1,
    borderWidth: 0.75,
    borderColor: "#cbd5e1",
    borderRadius: 3,
    overflow: "hidden",
  },
  blockTitle: {
    backgroundColor: "#f1f5f9",
    color: "#334155",
    fontSize: 8,
    fontWeight: 700,
    paddingHorizontal: 5,
    paddingVertical: 3,
    borderBottom: "0.75pt solid #cbd5e1",
    textTransform: "uppercase",
  },
  blockBody: { padding: 5 },
  fieldRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 2 },
  fieldLabel: { color: "#64748b" },
  fieldValue: { color: "#0f172a" },
  pair: { flexDirection: "row", marginBottom: 2 },
  pairLabel: { color: "#64748b", marginRight: 4 },
  pairValue: { fontWeight: 700 },
  destinatairesRow: { flexDirection: "row", gap: 4 },
  destBox: {
    flex: 1,
    borderWidth: 0.75,
    borderColor: "#cbd5e1",
    borderRadius: 2,
    padding: 4,
    fontSize: 8,
  },
  destBoxActive: {
    borderColor: "#334155",
    backgroundColor: "#f8fafc",
  },
  produitTitle: { fontSize: 11, fontWeight: 700, marginBottom: 4 },
  cols2: { flexDirection: "row", gap: 6 },
  innerBlock: {
    flex: 1,
    borderWidth: 0.5,
    borderColor: "#e2e8f0",
    borderRadius: 2,
    padding: 4,
  },
  innerTitle: {
    color: "#64748b",
    fontWeight: 700,
    marginBottom: 3,
    textTransform: "uppercase",
    fontSize: 7,
  },
  bulletLine: { marginBottom: 1.5 },
  signature: {
    marginTop: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    borderTop: "0.75pt solid #cbd5e1",
    paddingTop: 6,
  },
  signatureSigned: {
    color: "#047857",
    fontWeight: 700,
    marginTop: 2,
  },
  italic: { fontStyle: "italic", color: "#64748b" },
});

// -- Helpers ----------------------------------------------------------

function fmt(date: string | null | undefined, opts?: { dateOnly?: boolean }): string {
  if (!date) return "—";
  const d = new Date(date);
  if (opts?.dateOnly) return d.toLocaleDateString("fr-FR");
  return d.toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });
}

function chk(v: boolean): string {
  return v ? "☒" : "☐";
}

type OrdonnanceLite = {
  id: string;
  status: string;
  type: string;
  createdAt: string;
  signedAt: string | null;
  patient: { civilite: string; nom: string; prenom: string; dateNaissance: string };
  signer: { civilite: string; nom: string; prenom: string } | null;
};

// -- Sub-sections (shared) -------------------------------------------

function HeaderBlock({
  title,
  subtitle,
  ordId,
}: {
  title: string;
  subtitle: string;
  ordId: string;
}) {
  return (
    <View style={styles.header}>
      <Text style={styles.headerTitle}>{title}</Text>
      <Text style={styles.headerSub}>
        {subtitle} · ID {ordId.slice(-12)}
      </Text>
    </View>
  );
}

function PatientPrescripteurRow({
  ord,
  prescripteur,
  etablissement,
  initiation,
  weight,
}: {
  ord: OrdonnanceLite;
  prescripteur:
    | { civilite?: string; nom: string; prenom: string; rpps?: string | null; telephone?: string | null }
    | undefined;
  etablissement:
    | {
        raisonSociale: string;
        adresse: string;
        finess: string;
        numAm?: string | null;
      }
    | undefined;
  initiation: boolean;
  weight?: number | null;
}) {
  return (
    <>
      <View style={styles.row}>
        <View style={styles.block}>
          <Text style={styles.blockTitle}>Prescription</Text>
          <View style={styles.blockBody}>
            <View style={styles.pair}>
              <Text style={styles.pairLabel}>Date :</Text>
              <Text style={styles.pairValue}>{fmt(ord.createdAt, { dateOnly: true })}</Text>
            </View>
            <Text style={styles.bulletLine}>
              {chk(initiation)} Initiation
            </Text>
            <Text style={styles.bulletLine}>
              {chk(!initiation)} Renouvellement / modification
            </Text>
          </View>
        </View>

        <View style={styles.block}>
          <Text style={styles.blockTitle}>Patient</Text>
          <View style={styles.blockBody}>
            <View style={styles.pair}>
              <Text style={styles.pairLabel}>Nom :</Text>
              <Text style={styles.pairValue}>
                {ord.patient.civilite} {ord.patient.prenom} {ord.patient.nom}
              </Text>
            </View>
            <View style={styles.pair}>
              <Text style={styles.pairLabel}>Naissance :</Text>
              <Text style={styles.pairValue}>{fmt(ord.patient.dateNaissance, { dateOnly: true })}</Text>
            </View>
            {weight && (
              <View style={styles.pair}>
                <Text style={styles.pairLabel}>Poids :</Text>
                <Text style={styles.pairValue}>{weight} kg</Text>
              </View>
            )}
          </View>
        </View>
      </View>

      <View style={styles.row}>
        <View style={styles.block}>
          <Text style={styles.blockTitle}>Prescripteur</Text>
          <View style={styles.blockBody}>
            <View style={styles.pair}>
              <Text style={styles.pairLabel}>Nom :</Text>
              <Text style={styles.pairValue}>
                {prescripteur
                  ? `${prescripteur.civilite ?? ""} ${prescripteur.prenom} ${prescripteur.nom}`.trim()
                  : "—"}
              </Text>
            </View>
            <View style={styles.pair}>
              <Text style={styles.pairLabel}>RPPS :</Text>
              <Text style={styles.pairValue}>{prescripteur?.rpps ?? "—"}</Text>
            </View>
            <View style={styles.pair}>
              <Text style={styles.pairLabel}>Téléphone :</Text>
              <Text style={styles.pairValue}>{prescripteur?.telephone ?? "—"}</Text>
            </View>
          </View>
        </View>

        <View style={styles.block}>
          <Text style={styles.blockTitle}>Établissement</Text>
          <View style={styles.blockBody}>
            <View style={styles.pair}>
              <Text style={styles.pairLabel}>Raison sociale :</Text>
              <Text style={styles.pairValue}>{etablissement?.raisonSociale ?? "—"}</Text>
            </View>
            <View style={styles.pair}>
              <Text style={styles.pairLabel}>Adresse :</Text>
              <Text style={styles.pairValue}>{etablissement?.adresse ?? "—"}</Text>
            </View>
            <View style={styles.pair}>
              <Text style={styles.pairLabel}>FINESS :</Text>
              <Text style={styles.pairValue}>{etablissement?.finess ?? "—"}</Text>
            </View>
            <View style={styles.pair}>
              <Text style={styles.pairLabel}>N° AM :</Text>
              <Text style={styles.pairValue}>{etablissement?.numAm ?? "—"}</Text>
            </View>
          </View>
        </View>
      </View>
    </>
  );
}

function SignatureBlock({ ord }: { ord: OrdonnanceLite }) {
  return (
    <View style={styles.signature}>
      <Text style={styles.italic}>Signature électronique apposée par le prescripteur.</Text>
      {ord.status === "signed" && ord.signer ? (
        <View>
          <Text style={{ fontWeight: 700 }}>
            {ord.signer.civilite} {ord.signer.prenom} {ord.signer.nom}
          </Text>
          <Text style={{ fontSize: 8, color: "#64748b" }}>
            Signée le {fmt(ord.signedAt)}
          </Text>
          <Text style={styles.signatureSigned}>✓ Signature électronique</Text>
        </View>
      ) : (
        <Text style={styles.italic}>[ En attente de signature ]</Text>
      )}
    </View>
  );
}

// -- PERFADOM PDF -----------------------------------------------------

export function PerfadomPdfDocument({
  ord,
  metadata,
}: {
  ord: OrdonnanceLite;
  metadata: PerfadomMetadata;
}) {
  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <HeaderBlock
          title="Formulaire PERFADOM (S3327)"
          subtitle="Perfusion à domicile"
          ordId={ord.id}
        />
        <PatientPrescripteurRow
          ord={ord}
          prescripteur={metadata.prescripteur}
          etablissement={metadata.etablissement}
          initiation={metadata.initiation}
          weight={metadata.patient.poidsKg}
        />

        {/* Destinataires */}
        <View style={[styles.block, { marginBottom: 6 }]}>
          <Text style={styles.blockTitle}>Destinataires</Text>
          <View style={styles.blockBody}>
            <View style={styles.destinatairesRow}>
              {(["patient", "pharmacien_ville", "prestataire", "ide_liberal", "had"] as const).map((d) => (
                <View
                  key={d}
                  style={[
                    styles.destBox,
                    metadata.destinataires.includes(d) ? styles.destBoxActive : {},
                  ]}
                >
                  <Text>
                    {chk(metadata.destinataires.includes(d))} {DESTINATAIRE_LABEL[d]}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        </View>

        {/* Produits */}
        {metadata.produits.map((p, idx) => (
          <View key={idx} style={[styles.block, { marginBottom: 6 }]}>
            <Text style={styles.blockTitle}>Produit à perfuser n°{idx + 1}</Text>
            <View style={styles.blockBody}>
              <Text style={styles.produitTitle}>{p.denomination}</Text>

              <View style={[styles.cols2, { marginBottom: 6 }]}>
                <View style={styles.innerBlock}>
                  <Text style={styles.innerTitle}>Voie d'abord</Text>
                  <Text>{chk(true)} {VOIE_ABORD_LABEL[p.voieAbord]}</Text>
                </View>
                <View style={styles.innerBlock}>
                  <Text style={styles.innerTitle}>Mode d'administration</Text>
                  <Text>{chk(true)} {MODE_ADMIN_LABEL[p.modeAdmin]}</Text>
                  {p.transfuseur && <Text>{chk(true)} Transfuseur</Text>}
                </View>
              </View>

              <View style={styles.fieldRow}>
                <Text>Durée d'1 perfusion : <Text style={styles.pairValue}>{p.dureeAdminHeures ?? "—"} h</Text></Text>
                <Text>Fréquence : <Text style={styles.pairValue}>{p.frequenceParJour}/jour</Text></Text>
                <Text>Total perfusions : <Text style={styles.pairValue}>{p.nbPerfusionsTotal}</Text></Text>
              </View>
              <View style={styles.fieldRow}>
                <Text>Début cure : <Text style={styles.pairValue}>{fmt(p.dateDebutCure, { dateOnly: true })}</Text></Text>
                <Text>Durée cure : <Text style={styles.pairValue}>{p.dureeCureJours} j</Text></Text>
                <Text>Renouvelable : <Text style={styles.pairValue}>{p.renouvellements ?? 0} fois</Text></Text>
              </View>
              {p.entretienIntercure && (
                <Text>Entretien intercure : {ENTRETIEN_LABEL[p.entretienIntercure]}</Text>
              )}
            </View>
          </View>
        ))}

        {/* Cures PERF/NPAD */}
        {metadata.curePerfNpad && (
          <View style={[styles.block, { marginBottom: 6 }]}>
            <Text style={styles.blockTitle}>Cures de PERF ou NPAD</Text>
            <View style={styles.blockBody}>
              <Text style={styles.bulletLine}>
                Cure dans les 26 dernières semaines : {chk(metadata.curePerfNpad.beneficie26Semaines)} Oui {" "}
                {chk(!metadata.curePerfNpad.beneficie26Semaines)} Non
              </Text>
              <Text style={styles.bulletLine}>
                Cure en cours : {chk(metadata.curePerfNpad.cureEnCours)} Oui {" "}
                {chk(!metadata.curePerfNpad.cureEnCours)} Non
              </Text>
            </View>
          </View>
        )}

        <SignatureBlock ord={ord} />
      </Page>
    </Document>
  );
}

// -- Ordonnance classique (standard) PDF -----------------------------

const MACHINE_TYPE_LABEL: Record<string, string> = {
  CPAP: "PPC / CPAP",
  oxygene: "Oxygénothérapie",
  perfusion: "Perfusion",
  dialyse: "Dialyse",
  nutrition_enterale: "Nutrition entérale",
};

export function OrdonnanceClassiquePdfDocument({
  ord,
  prescripteur,
  items,
}: {
  ord: OrdonnanceLite & { motif?: string | null; notes?: string | null };
  prescripteur: PrescripteurInfo;
  items: OrdonnanceItemInfo[];
}) {
  const etab = prescripteur?.etablissement;
  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <HeaderBlock
          title="Ordonnance"
          subtitle={ord.motif ?? "Prescription"}
          ordId={ord.id}
        />

        <View style={styles.row}>
          <View style={styles.block}>
            <Text style={styles.blockTitle}>Prescripteur</Text>
            <View style={styles.blockBody}>
              <Text style={styles.pairValue}>
                {prescripteur
                  ? `${prescripteur.civilite} ${prescripteur.prenom} ${prescripteur.nom}`
                  : "À compléter"}
              </Text>
              {prescripteur?.specialite ? (
                <Text style={{ color: "#64748b" }}>{prescripteur.specialite}</Text>
              ) : null}
              {etab ? (
                <Text style={{ color: "#64748b", marginTop: 2 }}>
                  {etab.raisonSociale}
                  {etab.adresse ? ` — ${etab.adresse}` : ""}
                </Text>
              ) : null}
              <Text style={{ color: "#64748b", marginTop: 2 }}>
                {prescripteur?.rpps ? `RPPS ${prescripteur.rpps}` : ""}
                {prescripteur?.rpps && prescripteur?.telephone ? " · " : ""}
                {prescripteur?.telephone ? `Tél. ${prescripteur.telephone}` : ""}
              </Text>
            </View>
          </View>
          <View style={styles.block}>
            <Text style={styles.blockTitle}>Patient</Text>
            <View style={styles.blockBody}>
              <View style={styles.pair}>
                <Text style={styles.pairLabel}>Nom :</Text>
                <Text style={styles.pairValue}>
                  {ord.patient.civilite} {ord.patient.prenom} {ord.patient.nom}
                </Text>
              </View>
              <View style={styles.pair}>
                <Text style={styles.pairLabel}>Naissance :</Text>
                <Text style={styles.pairValue}>
                  {fmt(ord.patient.dateNaissance, { dateOnly: true })}
                </Text>
              </View>
              <View style={styles.pair}>
                <Text style={styles.pairLabel}>Date :</Text>
                <Text style={styles.pairValue}>
                  {fmt(ord.createdAt, { dateOnly: true })}
                </Text>
              </View>
            </View>
          </View>
        </View>

        <View style={[styles.block, { marginBottom: 6 }]}>
          <Text style={styles.blockTitle}>Prescription</Text>
          <View style={styles.blockBody}>
            {items.length === 0 ? (
              <Text style={styles.italic}>Aucun élément prescrit.</Text>
            ) : (
              items.map((it, i) => {
                const isMachine = it.type === "machine" && it.machine;
                const title = isMachine
                  ? `${it.machine!.modele}${it.machine!.marque ? ` (${it.machine!.marque})` : ""}${it.machine!.type ? ` — ${MACHINE_TYPE_LABEL[it.machine!.type] ?? it.machine!.type}` : ""}`
                  : it.medication
                    ? `${it.medication.nomCommercial}${it.medication.dosageDefault ? ` ${it.medication.dosageDefault}` : ""}${it.medication.dci ? ` (${it.medication.dci})` : ""}${it.medication.formeGalenique ? ` — ${it.medication.formeGalenique}` : ""}`
                    : "Élément";
                const details = [
                  it.posologie ?? null,
                  it.quantite ? `Quantité : ${it.quantite}` : null,
                  it.dureeJours ? `Durée : ${it.dureeJours} j` : null,
                ]
                  .filter(Boolean)
                  .join(" · ");
                return (
                  <View key={i} style={{ marginBottom: 5 }}>
                    <Text style={styles.pairValue}>
                      {i + 1}. {title}
                    </Text>
                    {details ? (
                      <Text style={{ color: "#64748b", marginLeft: 10 }}>
                        {details}
                      </Text>
                    ) : null}
                  </View>
                );
              })
            )}
          </View>
        </View>

        <SignatureBlock ord={ord} />
      </Page>
    </Document>
  );
}

// -- OAH PDF ----------------------------------------------------------

export function OahPdfDocument({
  ord,
  metadata,
}: {
  ord: OrdonnanceLite;
  metadata: OahMetadata;
}) {
  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <HeaderBlock
          title="Formulaire Oxygénothérapie À Domicile (S3326)"
          subtitle={metadata.type === "OLT" ? "Oxygénothérapie de Longue Durée" : "Oxygénothérapie de Court Terme"}
          ordId={ord.id}
        />
        <PatientPrescripteurRow
          ord={ord}
          prescripteur={metadata.prescripteur}
          etablissement={metadata.etablissement}
          initiation={metadata.initiation}
        />

        <View style={[styles.block, { marginBottom: 6 }]}>
          <Text style={styles.blockTitle}>Type d'oxygénothérapie</Text>
          <View style={styles.blockBody}>
            <View style={styles.cols2}>
              {(["OCT", "OLT"] as const).map((t) => (
                <View key={t} style={[styles.destBox, metadata.type === t ? styles.destBoxActive : {}]}>
                  <Text>
                    {chk(metadata.type === t)} {OAH_TYPE_LABEL[t]}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        </View>

        <View style={[styles.block, { marginBottom: 6 }]}>
          <Text style={styles.blockTitle}>Indications cliniques</Text>
          <View style={styles.blockBody}>
            {(["hypoxemie_repos", "hypoxemie_effort", "syndrome_apnee_sommeil", "post_chirurgie", "autre"] as const).map((ind) => (
              <Text key={ind} style={styles.bulletLine}>
                {chk(metadata.indications.includes(ind))} {OAH_INDICATION_LABEL[ind]}
                {ind === "autre" && metadata.indicationAutre ? ` : ${metadata.indicationAutre}` : ""}
              </Text>
            ))}
          </View>
        </View>

        <View style={[styles.block, { marginBottom: 6 }]}>
          <Text style={styles.blockTitle}>Source d'oxygène</Text>
          <View style={styles.blockBody}>
            <View style={styles.cols2}>
              {(["concentrateur_fixe", "concentrateur_portable", "o2_liquide", "o2_gazeux"] as const).map((s) => (
                <View key={s} style={[styles.destBox, metadata.source === s ? styles.destBoxActive : {}]}>
                  <Text>
                    {chk(metadata.source === s)} {OAH_SOURCE_LABEL[s]}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        </View>

        <View style={[styles.block, { marginBottom: 6 }]}>
          <Text style={styles.blockTitle}>Posologie</Text>
          <View style={styles.blockBody}>
            <View style={styles.fieldRow}>
              <Text>Débit repos : <Text style={styles.pairValue}>{metadata.debit.repos ?? "—"} L/min</Text></Text>
              <Text>Débit effort : <Text style={styles.pairValue}>{metadata.debit.effort ?? "—"} L/min</Text></Text>
              <Text>Débit sommeil : <Text style={styles.pairValue}>{metadata.debit.sommeil ?? "—"} L/min</Text></Text>
            </View>
            <View style={styles.fieldRow}>
              <Text>Durée par 24 h : <Text style={styles.pairValue}>{metadata.dureeParJourHeures} heures</Text></Text>
              <Text>Durée prescription : <Text style={styles.pairValue}>{metadata.dureeMois} mois</Text></Text>
              <Text>
                Saturation cible :{" "}
                <Text style={styles.pairValue}>
                  {metadata.saturationCibleMin ?? "—"} – {metadata.saturationCibleMax ?? "—"} %
                </Text>
              </Text>
            </View>
            {metadata.deambulation !== undefined && (
              <Text style={styles.bulletLine}>
                {chk(metadata.deambulation)} Patient en déambulation (oxygène portable nécessaire)
              </Text>
            )}
          </View>
        </View>

        <SignatureBlock ord={ord} />
      </Page>
    </Document>
  );
}
