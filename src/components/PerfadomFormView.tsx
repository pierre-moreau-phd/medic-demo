"use client";

import {
  DESTINATAIRE_LABEL,
  ENTRETIEN_LABEL,
  type PerfadomDestinataire,
  type PerfadomMetadata,
  type PerfadomProduit,
} from "@/lib/perfadom";

type Props = {
  ordonnance: {
    id: string;
    status: string;
    createdAt: string;
    signedAt: string | null;
    patient: {
      civilite: string;
      nom: string;
      prenom: string;
      dateNaissance: string;
    };
    signer: { civilite: string; nom: string; prenom: string } | null;
  };
  metadata: PerfadomMetadata;
};

const ALL_DESTINATAIRES: PerfadomDestinataire[] = [
  "patient",
  "pharmacien_ville",
  "prestataire",
  "ide_liberal",
  "had",
];

function fmtDate(iso: string | null | undefined, opts?: { dateOnly?: boolean }): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (opts?.dateOnly) {
    return d.toLocaleDateString("fr-FR");
  }
  return d.toLocaleString("fr-FR", {
    dateStyle: "short",
    timeStyle: "short",
  });
}

function Box({ checked, label }: { checked: boolean; label: string }) {
  return (
    <span className="inline-flex items-baseline gap-1">
      <span className="font-mono text-base leading-none">
        {checked ? "☒" : "☐"}
      </span>
      <span>{label}</span>
    </span>
  );
}

function Field({
  label,
  value,
  inline = false,
}: {
  label: string;
  value: React.ReactNode;
  inline?: boolean;
}) {
  if (inline) {
    return (
      <span className="text-xs">
        <span className="text-slate-500">{label} : </span>
        <span className="text-slate-900 font-medium">{value || "—"}</span>
      </span>
    );
  }
  return (
    <div className="text-xs">
      <span className="text-slate-500">{label} : </span>
      <span className="text-slate-900 font-medium">{value || "—"}</span>
    </div>
  );
}

export function PerfadomFormView({ ordonnance, metadata }: Props) {
  return (
    <div className="perfadom-form bg-white text-[12px] leading-snug font-sans text-slate-900 space-y-2">
      {/* Bandeau supérieur — date + cases initiation/renouvellement + patient */}
      <div className="grid grid-cols-2 gap-2">
        <FormBox title="Cochez les cases correspondantes du formulaire">
          <div className="space-y-1">
            <Field
              label="Date de la prescription"
              value={fmtDate(ordonnance.createdAt, { dateOnly: true })}
              inline
            />
            <div className="flex flex-col gap-0.5 pt-1">
              <Box checked={metadata.initiation === true} label="Initiation d'une perfusion à domicile" />
              <Box
                checked={metadata.initiation === false}
                label="Renouvellement ou modification"
              />
            </div>
          </div>
        </FormBox>

        <FormBox title="PATIENT">
          <div className="grid grid-cols-2 gap-x-3 gap-y-0.5">
            <Field label="Nom" value={ordonnance.patient.nom} />
            <Field label="Prénom" value={ordonnance.patient.prenom} />
            <Field
              label="Date de naissance"
              value={fmtDate(ordonnance.patient.dateNaissance, { dateOnly: true })}
            />
            <Field
              label="Poids (kg)"
              value={metadata.patient.poidsKg ?? "—"}
            />
            <Field label="N° d'assuré" value="—" />
            <Box
              checked={metadata.patient.enALD ?? false}
              label="Soins en rapport avec une ALD"
            />
          </div>
        </FormBox>
      </div>

      {/* Prescripteur + Établissement */}
      <div className="grid grid-cols-2 gap-2">
        <FormBox title="PRESCRIPTEUR">
          <div className="grid grid-cols-2 gap-x-3 gap-y-0.5">
            <Field
              label="Nom"
              value={
                metadata.prescripteur
                  ? `${metadata.prescripteur.civilite ?? ""} ${metadata.prescripteur.nom}`.trim()
                  : "—"
              }
            />
            <Field label="Prénom" value={metadata.prescripteur?.prenom ?? "—"} />
            <Field
              label="Téléphone"
              value={metadata.prescripteur?.telephone ?? "—"}
            />
            <Field
              label="Identifiant (RPPS)"
              value={metadata.prescripteur?.rpps ?? "—"}
            />
          </div>
        </FormBox>

        <FormBox title="ÉTABLISSEMENT DE SANTÉ DU PRESCRIPTEUR">
          <div className="grid grid-cols-2 gap-x-3 gap-y-0.5">
            <Field
              label="Raison sociale"
              value={metadata.etablissement?.raisonSociale ?? "—"}
            />
            <Field label="Adresse" value={metadata.etablissement?.adresse ?? "—"} />
            <Field
              label="N° FINESS géographique"
              value={metadata.etablissement?.finess ?? "—"}
            />
            <Field
              label="N° AM"
              value={metadata.etablissement?.numAm ?? "—"}
            />
          </div>
        </FormBox>
      </div>

      {/* Destinataires */}
      <FormBox title="DESTINATAIRES et/ou OBJET">
        <div className="grid grid-cols-5 gap-2 text-[11px]">
          {ALL_DESTINATAIRES.map((d) => (
            <div
              key={d}
              className={`border rounded p-1.5 ${
                metadata.destinataires.includes(d)
                  ? "border-slate-700 bg-slate-50"
                  : "border-slate-200"
              }`}
            >
              <Box
                checked={metadata.destinataires.includes(d)}
                label={DESTINATAIRE_LABEL[d]}
              />
            </div>
          ))}
        </div>
      </FormBox>

      {/* Produits */}
      {metadata.produits.map((p, idx) => (
        <ProduitBox key={idx} index={idx + 1} produit={p} />
      ))}

      {/* PERF/NPAD */}
      {metadata.curePerfNpad && (
        <FormBox title="Cures de PERF ou NPAD">
          <div className="space-y-1">
            <div className="text-[11px] italic text-slate-600">
              À la connaissance du prescripteur, le patient a-t-il bénéficié « en
              ville » d'une cure de perfusion à domicile ou de NPAD dans les 26
              dernières semaines ?
            </div>
            <div className="flex gap-4">
              <Box
                checked={metadata.curePerfNpad.beneficie26Semaines === true}
                label="Oui"
              />
              <Box
                checked={metadata.curePerfNpad.beneficie26Semaines === false}
                label="Non"
              />
            </div>
            <div className="text-[11px] italic text-slate-600 pt-1">
              Le patient a-t-il une cure de perfusion à domicile ou de NPAD en
              cours « en ville » ?
            </div>
            <div className="flex gap-4">
              <Box
                checked={metadata.curePerfNpad.cureEnCours === true}
                label="Oui"
              />
              <Box
                checked={metadata.curePerfNpad.cureEnCours === false}
                label="Non"
              />
            </div>
          </div>
        </FormBox>
      )}

      {/* Signature */}
      <FormBox title="SIGNATURE">
        <div className="flex justify-between items-end min-h-[60px]">
          <div className="text-[11px] italic text-slate-500">
            Si d'autres cures de produits sont prescrites, compléter par un ou
            plusieurs autres formulaire(s).
          </div>
          {ordonnance.status === "signed" && ordonnance.signer ? (
            <div className="text-right">
              <div className="font-medium">
                {ordonnance.signer.civilite} {ordonnance.signer.prenom}{" "}
                {ordonnance.signer.nom}
              </div>
              <div className="text-[11px] text-slate-500">
                Signée le {fmtDate(ordonnance.signedAt)}
              </div>
              <div className="mt-1 text-emerald-700 text-[11px] font-medium">
                ✓ Signature électronique apposée
              </div>
            </div>
          ) : (
            <div className="text-right text-slate-400 italic text-[11px]">
              [En attente de signature]
            </div>
          )}
        </div>
      </FormBox>
    </div>
  );
}

function FormBox({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="border border-slate-300 rounded">
      <div className="bg-slate-100 px-2 py-1 text-[11px] font-bold uppercase tracking-wide text-slate-700 border-b border-slate-300">
        {title}
      </div>
      <div className="p-2">{children}</div>
    </div>
  );
}

function ProduitBox({ index, produit }: { index: number; produit: PerfadomProduit }) {
  const isVC = produit.voieAbord.startsWith("vc_");
  return (
    <FormBox title={`Produit à perfuser n°${index}`}>
      <div className="space-y-2">
        <div>
          <div className="text-[10px] uppercase tracking-wide text-slate-500">
            Dénomination — dosage — posologie
          </div>
          <div className="font-bold text-base">{produit.denomination}</div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {/* Voie d'abord */}
          <div className="border border-slate-200 rounded p-1.5">
            <div className="text-[10px] uppercase font-medium text-slate-500 mb-1">
              Voie d'abord
            </div>
            <div className="space-y-0.5 text-[11px]">
              <Box
                checked={isVC}
                label="Veineuse centrale :"
              />
              <div className="ml-4 space-y-0.5">
                <Box
                  checked={produit.voieAbord === "vc_chambre_implantable"}
                  label="chambre implantable"
                />
                <Box
                  checked={produit.voieAbord === "vc_catheter_central"}
                  label="cathéter central"
                />
                <Box
                  checked={produit.voieAbord === "vc_picc"}
                  label="cathéter central à insertion périphérique (PICC)"
                />
              </div>
              <Box
                checked={produit.voieAbord === "peri_nerveuse"}
                label="Péri-nerveuse"
              />
              <Box
                checked={produit.voieAbord === "v_peripherique"}
                label="Veineuse périphérique"
              />
              <Box
                checked={produit.voieAbord === "sous_cutanee"}
                label="Sous-cutanée"
              />
            </div>
          </div>

          {/* Mode d'administration */}
          <div className="border border-slate-200 rounded p-1.5">
            <div className="text-[10px] uppercase font-medium text-slate-500 mb-1">
              Mode d'administration
            </div>
            <div className="space-y-0.5 text-[11px]">
              <Box checked={produit.modeAdmin === "gravite"} label="Gravité" />
              <Box checked={produit.modeAdmin === "diffuseur"} label="Diffuseur" />
              <Box
                checked={
                  produit.modeAdmin === "systeme_actif_ambulatoire" ||
                  produit.modeAdmin === "systeme_actif_fixe"
                }
                label="Système actif électrique :"
              />
              <div className="ml-4 space-y-0.5">
                <Box
                  checked={produit.modeAdmin === "systeme_actif_ambulatoire"}
                  label="ambulatoire"
                />
                <Box
                  checked={produit.modeAdmin === "systeme_actif_fixe"}
                  label="fixe"
                />
              </div>
              <Box
                checked={produit.remplissageEtablissement === true}
                label="Remplissage sous l'égide d'un étab. de santé"
              />
              <Box
                checked={produit.transfuseur === true}
                label="Transfuseur (PSL)"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-1">
          <Field
            label="Durée d'une perfusion"
            value={
              produit.dureeAdminHeures !== undefined
                ? `${produit.dureeAdminHeures} h${produit.dureeAdminMinutes ? ` ${produit.dureeAdminMinutes} min` : ""}`
                : "—"
            }
          />
          <Field
            label="Fréquence"
            value={`${produit.frequenceParJour} par jour`}
          />
          <Field
            label="Nombre total de perfusions (sur la cure)"
            value={produit.nbPerfusionsTotal}
          />
          <Field
            label="Date de début de cure"
            value={fmtDate(produit.dateDebutCure, { dateOnly: true })}
          />
          <Field
            label="Durée de la cure"
            value={`${produit.dureeCureJours} jours${
              produit.renouvellements
                ? `, renouvelable ${produit.renouvellements} fois`
                : ""
            }`}
          />
          <Field
            label="Entretien intercure"
            value={
              produit.entretienIntercure
                ? ENTRETIEN_LABEL[produit.entretienIntercure]
                : "—"
            }
          />
        </div>

        <div>
          <Box
            checked={produit.perfuserSeul === true}
            label="Si le traitement est à perfuser SEUL"
          />
        </div>
      </div>
    </FormBox>
  );
}
