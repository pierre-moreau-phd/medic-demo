"use client";

// Ordonnance « classique » (prescription libre) pour les ordonnances de type
// standard — celles qui n'ont pas de formulaire réglementaire dédié
// (PERFADOM S3327 / OAH S3326). Présentation façon ordonnance médicale.

export type PrescripteurInfo = {
  civilite: string;
  nom: string;
  prenom: string;
  specialite?: string | null;
  rpps?: string | null;
  telephone?: string | null;
  etablissement?: {
    raisonSociale: string;
    adresse?: string | null;
    ville?: string | null;
    codePostal?: string | null;
    finess?: string | null;
  } | null;
} | null;

export type OrdonnanceItemInfo = {
  type: string;
  quantite: number;
  dureeJours?: number | null;
  posologie?: string | null;
  notes?: string | null;
  machine?: { modele: string; marque?: string | null; type?: string | null } | null;
  medication?: {
    nomCommercial: string;
    dci?: string | null;
    dosageDefault?: string | null;
    formeGalenique?: string | null;
  } | null;
};

export type OrdonnanceClassiqueData = {
  id: string;
  status: string;
  createdAt: string;
  signedAt: string | null;
  motif?: string | null;
  notes?: string | null;
  patient: {
    civilite: string;
    nom: string;
    prenom: string;
    dateNaissance: string;
  };
  signer: { civilite: string; nom: string; prenom: string } | null;
};

function fmtDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("fr-FR");
}

function fmtDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("fr-FR", {
    dateStyle: "short",
    timeStyle: "short",
  });
}

function age(iso: string): number {
  const dn = new Date(iso);
  const now = new Date();
  let a = now.getFullYear() - dn.getFullYear();
  const m = now.getMonth() - dn.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < dn.getDate())) a--;
  return a;
}

const MACHINE_TYPE_LABEL: Record<string, string> = {
  CPAP: "PPC / CPAP",
  oxygene: "Oxygénothérapie",
  perfusion: "Perfusion",
  dialyse: "Dialyse",
  nutrition_enterale: "Nutrition entérale",
};

export function OrdonnanceClassiqueView({
  ordonnance,
  prescripteur,
  items,
}: {
  ordonnance: OrdonnanceClassiqueData;
  prescripteur: PrescripteurInfo;
  items: OrdonnanceItemInfo[];
}) {
  const etab = prescripteur?.etablissement;
  return (
    <div className="perfadom-form mx-auto max-w-[760px] bg-white p-6 font-sans text-[13px] leading-relaxed text-slate-900">
      {/* En-tête : prescripteur (gauche) — patient + date (droite) */}
      <div className="flex flex-wrap items-start justify-between gap-6 border-b-2 border-slate-900 pb-4">
        <div className="min-w-0">
          <p className="text-[15px] font-bold">
            {prescripteur
              ? `${prescripteur.civilite} ${prescripteur.prenom} ${prescripteur.nom}`
              : "Prescripteur à compléter"}
          </p>
          {prescripteur?.specialite && (
            <p className="text-slate-600">{prescripteur.specialite}</p>
          )}
          {etab && (
            <p className="mt-1 text-xs text-slate-600">
              {etab.raisonSociale}
              {etab.adresse ? ` — ${etab.adresse}` : ""}
              {etab.codePostal || etab.ville
                ? `, ${etab.codePostal ?? ""} ${etab.ville ?? ""}`.trimEnd()
                : ""}
            </p>
          )}
          <p className="mt-1 text-xs text-slate-500">
            {prescripteur?.rpps ? `RPPS ${prescripteur.rpps}` : ""}
            {prescripteur?.rpps && prescripteur?.telephone ? " · " : ""}
            {prescripteur?.telephone ? `Tél. ${prescripteur.telephone}` : ""}
          </p>
        </div>
        <div className="text-right text-xs">
          <p className="text-slate-500">
            {etab?.ville ?? "Amiens"}, le{" "}
            <span className="font-semibold text-slate-900">
              {fmtDate(ordonnance.createdAt)}
            </span>
          </p>
          <div className="mt-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-left">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              Patient
            </p>
            <p className="text-[13px] font-semibold text-slate-900">
              {ordonnance.patient.civilite} {ordonnance.patient.prenom}{" "}
              {ordonnance.patient.nom}
            </p>
            <p className="text-slate-500">
              {ordonnance.patient.civilite === "M." ? "Né" : "Née"} le{" "}
              {fmtDate(ordonnance.patient.dateNaissance)} (
              {age(ordonnance.patient.dateNaissance)} ans)
            </p>
          </div>
        </div>
      </div>

      {/* Titre */}
      <div className="mt-5 text-center">
        <h2 className="text-lg font-bold uppercase tracking-[0.2em] text-slate-900">
          Ordonnance
        </h2>
        {ordonnance.motif && (
          <p className="mt-1 text-xs italic text-slate-500">
            {ordonnance.motif}
          </p>
        )}
      </div>

      {/* Corps — prescription */}
      <div className="mt-4 min-h-[180px]">
        <p className="mb-2 text-lg font-serif italic text-slate-700">℞</p>
        {items.length === 0 ? (
          <p className="text-sm italic text-slate-400">
            Aucun élément prescrit.
          </p>
        ) : (
          <ol className="space-y-3">
            {items.map((it, i) => {
              const isMachine = it.type === "machine" && it.machine;
              return (
                <li key={i} className="flex gap-3">
                  <span className="mt-0.5 font-semibold text-slate-400">
                    {i + 1}.
                  </span>
                  <div className="min-w-0 flex-1">
                    {isMachine ? (
                      <p className="font-semibold">
                        {it.machine!.modele}
                        {it.machine!.marque ? (
                          <span className="font-normal text-slate-500">
                            {" "}
                            ({it.machine!.marque})
                          </span>
                        ) : null}
                        {it.machine!.type ? (
                          <span className="font-normal text-slate-500">
                            {" "}
                            —{" "}
                            {MACHINE_TYPE_LABEL[it.machine!.type] ??
                              it.machine!.type}
                          </span>
                        ) : null}
                      </p>
                    ) : it.medication ? (
                      <p className="font-semibold">
                        {it.medication.nomCommercial}
                        {it.medication.dosageDefault ? (
                          <span> {it.medication.dosageDefault}</span>
                        ) : null}
                        {it.medication.dci ? (
                          <span className="font-normal text-slate-500">
                            {" "}
                            ({it.medication.dci})
                          </span>
                        ) : null}
                        {it.medication.formeGalenique ? (
                          <span className="font-normal text-slate-500">
                            {" "}
                            — {it.medication.formeGalenique}
                          </span>
                        ) : null}
                      </p>
                    ) : (
                      <p className="font-semibold text-slate-500">Élément</p>
                    )}
                    <p className="text-xs text-slate-600">
                      {it.posologie ? (
                        <span className="italic">{it.posologie}</span>
                      ) : null}
                      {it.posologie && (it.quantite || it.dureeJours) ? " · " : ""}
                      {it.quantite ? `Quantité : ${it.quantite}` : ""}
                      {it.quantite && it.dureeJours ? " · " : ""}
                      {it.dureeJours ? `Durée : ${it.dureeJours} jours` : ""}
                    </p>
                    {it.notes && (
                      <p className="text-xs text-slate-400">{it.notes}</p>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>

      {ordonnance.notes && (
        <div className="mt-4 border-t border-slate-200 pt-2 text-xs text-slate-600">
          <span className="font-semibold text-slate-500">Notes : </span>
          {ordonnance.notes}
        </div>
      )}

      {/* Signature */}
      <div className="mt-6 flex items-end justify-end border-t border-slate-200 pt-4">
        <div className="text-right">
          {ordonnance.status === "signed" && ordonnance.signer ? (
            <>
              <p className="font-semibold">
                {ordonnance.signer.civilite} {ordonnance.signer.prenom}{" "}
                {ordonnance.signer.nom}
              </p>
              <p className="text-[11px] text-slate-500">
                Signée le {fmtDateTime(ordonnance.signedAt)}
              </p>
              <p className="mt-0.5 text-[11px] font-medium text-emerald-700">
                ✓ Signature électronique apposée
              </p>
            </>
          ) : (
            <p className="text-[11px] italic text-slate-400">
              [En attente de signature]
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
