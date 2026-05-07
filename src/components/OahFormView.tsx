"use client";

import {
  OAH_INDICATION_LABEL,
  OAH_SOURCE_LABEL,
  OAH_TYPE_LABEL,
  type OahMetadata,
  type OahSource,
  type OahType,
  type OahIndication,
} from "@/lib/oah";
import { Box, Field, FormBox, fmtDate } from "./form-bricks";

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
  metadata: OahMetadata;
};

const ALL_SOURCES: OahSource[] = [
  "concentrateur_fixe",
  "concentrateur_portable",
  "o2_liquide",
  "o2_gazeux",
];

const ALL_INDICATIONS: OahIndication[] = [
  "hypoxemie_repos",
  "hypoxemie_effort",
  "syndrome_apnee_sommeil",
  "post_chirurgie",
  "autre",
];

const ALL_TYPES: OahType[] = ["OCT", "OLT"];

export function OahFormView({ ordonnance, metadata }: Props) {
  return (
    <div className="oah-form bg-white text-[12px] leading-snug font-sans text-slate-900 space-y-2">
      {/* En-tête : initiation/renouvellement + patient */}
      <div className="grid grid-cols-2 gap-2">
        <FormBox title="Cochez les cases correspondantes du formulaire">
          <div className="space-y-1">
            <Field
              label="Date de la prescription"
              value={fmtDate(ordonnance.createdAt, { dateOnly: true })}
              inline
            />
            <div className="flex flex-col gap-0.5 pt-1">
              <Box
                checked={metadata.initiation === true}
                label="Initiation d'oxygénothérapie à domicile"
              />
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
            <Field label="N° d'assuré" value="—" />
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
            <Field label="Téléphone" value={metadata.prescripteur?.telephone ?? "—"} />
            <Field label="Identifiant (RPPS)" value={metadata.prescripteur?.rpps ?? "—"} />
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
              label="N° FINESS"
              value={metadata.etablissement?.finess ?? "—"}
            />
            <Field label="N° AM" value={metadata.etablissement?.numAm ?? "—"} />
          </div>
        </FormBox>
      </div>

      {/* Type d'oxygénothérapie */}
      <FormBox title="Type d'oxygénothérapie">
        <div className="grid grid-cols-2 gap-2 text-[11px]">
          {ALL_TYPES.map((t) => (
            <div
              key={t}
              className={`border rounded p-1.5 ${
                metadata.type === t
                  ? "border-slate-700 bg-slate-50"
                  : "border-slate-200"
              }`}
            >
              <Box checked={metadata.type === t} label={OAH_TYPE_LABEL[t]} />
            </div>
          ))}
        </div>
      </FormBox>

      {/* Indications */}
      <FormBox title="Indications cliniques">
        <div className="grid grid-cols-2 gap-2 text-[11px]">
          {ALL_INDICATIONS.map((ind) => (
            <Box
              key={ind}
              checked={metadata.indications.includes(ind)}
              label={
                ind === "autre" && metadata.indicationAutre
                  ? `${OAH_INDICATION_LABEL[ind]} : ${metadata.indicationAutre}`
                  : OAH_INDICATION_LABEL[ind]
              }
            />
          ))}
        </div>
      </FormBox>

      {/* Source d'oxygène */}
      <FormBox title="Source d'oxygène">
        <div className="grid grid-cols-2 gap-2 text-[11px]">
          {ALL_SOURCES.map((s) => (
            <div
              key={s}
              className={`border rounded p-1.5 ${
                metadata.source === s
                  ? "border-slate-700 bg-slate-50"
                  : "border-slate-200"
              }`}
            >
              <Box checked={metadata.source === s} label={OAH_SOURCE_LABEL[s]} />
            </div>
          ))}
        </div>
      </FormBox>

      {/* Posologie : débit + durée */}
      <FormBox title="Posologie">
        <div className="grid grid-cols-3 gap-3 mb-2">
          <Field
            label="Débit au repos"
            value={metadata.debit.repos !== undefined ? `${metadata.debit.repos} L/min` : "—"}
          />
          <Field
            label="Débit à l'effort"
            value={metadata.debit.effort !== undefined ? `${metadata.debit.effort} L/min` : "—"}
          />
          <Field
            label="Débit au sommeil"
            value={metadata.debit.sommeil !== undefined ? `${metadata.debit.sommeil} L/min` : "—"}
          />
        </div>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Durée par 24 h" value={`${metadata.dureeParJourHeures} heures`} />
          <Field label="Durée de prescription" value={`${metadata.dureeMois} mois`} />
          <Field
            label="Saturation cible"
            value={
              metadata.saturationCibleMin !== undefined ||
              metadata.saturationCibleMax !== undefined
                ? `${metadata.saturationCibleMin ?? "—"} – ${metadata.saturationCibleMax ?? "—"} %`
                : "—"
            }
          />
        </div>
        {metadata.deambulation !== undefined && (
          <div className="mt-2 text-[11px]">
            <Box
              checked={metadata.deambulation === true}
              label="Patient en déambulation (oxygène portable nécessaire)"
            />
          </div>
        )}
      </FormBox>

      {/* Signature */}
      <FormBox title="SIGNATURE">
        <div className="flex justify-between items-end min-h-[60px]">
          <div className="text-[11px] italic text-slate-500">
            La prescription d'oxygénothérapie de longue durée doit être renouvelée
            tous les ans (cure annuelle).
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
