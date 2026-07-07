"use client";

import {
  ENTRETIEN_LABEL,
  type PerfadomDestinataire,
  type PerfadomMetadata,
  type PerfadomProduit,
} from "@/lib/perfadom";

// Reproduction fidèle du formulaire officiel « FORMULAIRE DE PRESCRIPTION DE
// PERFUSION À DOMICILE (VILLE OU HAD) » : bandeaux noirs/gris/olive, colonnes
// Voie d'abord / Mode d'administration, cases à cocher, mentions
// réglementaires, deux blocs produit, commentaire prescripteur et signature.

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
  commentaire?: string | null;
};

const OLIVE = "bg-[#7d7b52] text-white";

function fmtDate(
  iso: string | null | undefined,
  opts?: { dateOnly?: boolean },
): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (opts?.dateOnly) return d.toLocaleDateString("fr-FR");
  return d.toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });
}

function addDays(iso: string, days: number): string {
  const d = new Date(iso);
  d.setDate(d.getDate() + days);
  return d.toLocaleDateString("fr-FR");
}

function Box({
  checked,
  label,
  bold = false,
}: {
  checked: boolean;
  label?: React.ReactNode;
  bold?: boolean;
}) {
  return (
    <span className="inline-flex items-baseline gap-1">
      <span
        className={`inline-flex h-[11px] w-[11px] shrink-0 translate-y-[1px] items-center justify-center border border-slate-900 text-[9px] leading-none ${
          checked ? "font-bold" : ""
        }`}
      >
        {checked ? "✕" : " "}
      </span>
      {label != null && (
        <span className={bold ? "font-semibold" : undefined}>{label}</span>
      )}
    </span>
  );
}

function Dotted({ value }: { value?: React.ReactNode }) {
  return (
    <span className="inline-block min-w-[80px] border-b border-dotted border-slate-400 px-1 font-semibold">
      {value ?? " "}
    </span>
  );
}

function BandeauVertical({
  children,
  tone = "black",
}: {
  children: string;
  tone?: "black" | "olive";
}) {
  return (
    <div
      className={`flex w-6 shrink-0 items-center justify-center ${
        tone === "black" ? "bg-slate-900 text-white" : OLIVE
      }`}
    >
      <span
        className="whitespace-nowrap text-[9px] font-bold uppercase tracking-wider"
        style={{ writingMode: "vertical-rl", transform: "rotate(180deg)" }}
      >
        {children}
      </span>
    </div>
  );
}

function HeaderStrip({
  children,
  tone = "grey",
}: {
  children: React.ReactNode;
  tone?: "grey" | "black";
}) {
  return (
    <div
      className={`px-1.5 py-0.5 text-center text-[10px] font-bold uppercase tracking-wide ${
        tone === "black"
          ? "bg-slate-900 text-white"
          : "bg-slate-300 text-slate-900"
      }`}
    >
      {children}
    </div>
  );
}

const EMPTY_PRODUIT: PerfadomProduit | null = null;

export function PerfadomFormView({ ordonnance, metadata, commentaire }: Props) {
  const d = (x: PerfadomDestinataire) => metadata.destinataires.includes(x);
  const produits: Array<PerfadomProduit | null> = [
    metadata.produits[0] ?? EMPTY_PRODUIT,
    metadata.produits[1] ?? EMPTY_PRODUIT,
    ...metadata.produits.slice(2),
  ];

  return (
    <div className="perfadom-form space-y-1.5 bg-white font-sans text-[11px] leading-snug text-slate-900">
      <h2 className="text-center text-[13px] font-bold uppercase tracking-wide">
        Formulaire de prescription de perfusion à domicile (ville ou HAD)
      </h2>

      {/* Rangée 1 — cases formulaire + patient */}
      <div className="grid grid-cols-2 gap-1.5">
        <div className="border border-slate-900">
          <HeaderStrip>Cocher les cases correspondantes du formulaire</HeaderStrip>
          <div className="space-y-1 p-1.5">
            <div>
              Date de la prescription :{" "}
              <Dotted value={fmtDate(ordonnance.createdAt, { dateOnly: true })} />
            </div>
            <div>
              <Box
                checked={metadata.initiation === true}
                label="Initiation d'une perfusion à domicile"
              />
            </div>
            <div>
              <Box
                checked={metadata.initiation === false}
                label="Renouvellement ou modification"
              />
            </div>
          </div>
        </div>
        <div className="border border-slate-900">
          <HeaderStrip tone="black">Patient</HeaderStrip>
          <div className="grid grid-cols-2 gap-x-3 gap-y-1 p-1.5">
            <div>
              Nom : <Dotted value={ordonnance.patient.nom} />
            </div>
            <div>
              Prénom : <Dotted value={ordonnance.patient.prenom} />
            </div>
            <div>
              Date de naissance :{" "}
              <Dotted
                value={fmtDate(ordonnance.patient.dateNaissance, {
                  dateOnly: true,
                })}
              />
            </div>
            <div>
              Poids (en kg) :{" "}
              <Dotted value={metadata.patient.poidsKg ?? undefined} />
            </div>
            <div>
              N° d'assuré : <Dotted />
            </div>
            <div>
              <Box
                checked={metadata.patient.enALD ?? false}
                label="Soins en rapport avec une ALD"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Rangée 2 — prescripteur + structure */}
      <div className="grid grid-cols-2 gap-1.5">
        <div className="border border-slate-900">
          <HeaderStrip>Identité du prescripteur</HeaderStrip>
          <div className="space-y-1 p-1.5">
            <div>
              Nom :{" "}
              <Dotted
                value={
                  metadata.prescripteur
                    ? `${metadata.prescripteur.civilite ?? ""} ${metadata.prescripteur.nom}`.trim()
                    : undefined
                }
              />
            </div>
            <div>
              Prénom : <Dotted value={metadata.prescripteur?.prenom} />
            </div>
            <div>
              Téléphone : <Dotted value={metadata.prescripteur?.telephone} />
            </div>
            <div>
              Identifiant RPPS* : <Dotted value={metadata.prescripteur?.rpps} />
            </div>
            <div className="text-[9px] italic text-slate-500">
              *(répertoire partagé des professionnels de santé)
            </div>
          </div>
        </div>
        <div className="border border-slate-900">
          <HeaderStrip>
            Structure d'exercice du prescripteur (cabinet, éts ou centre de
            santé)
          </HeaderStrip>
          <div className="space-y-1 p-1.5">
            <div>
              Raison sociale :{" "}
              <Dotted value={metadata.etablissement?.raisonSociale} />
            </div>
            <div>
              Adresse :{" "}
              <Dotted
                value={
                  metadata.etablissement
                    ? `${metadata.etablissement.adresse}${metadata.etablissement.codePostal ? `, ${metadata.etablissement.codePostal}` : ""}${metadata.etablissement.ville ? ` ${metadata.etablissement.ville}` : ""}`
                    : undefined
                }
              />
            </div>
            <div className="flex flex-wrap gap-x-4">
              <span>
                N° Finess** géographique :{" "}
                <Dotted value={metadata.etablissement?.finess} />
              </span>
              <span>
                N° AM*** : <Dotted value={metadata.etablissement?.numAm} />
              </span>
            </div>
            <div className="text-[9px] italic text-slate-500">
              **(fichier national des établissements sanitaires et sociaux) ·
              ***(numéro assurance maladie du prescripteur)
            </div>
          </div>
        </div>
      </div>

      {/* Destinataires */}
      <div className="flex border border-slate-900">
        <BandeauVertical>Destinataires et/ou objet</BandeauVertical>
        <div className="grid flex-1 grid-cols-[70px_1fr_1fr_1fr_110px]">
          <div className="border-r border-slate-900">
            <HeaderStrip tone="black">Patient</HeaderStrip>
            <div className="flex items-center justify-center p-1.5">
              <Box checked={d("patient")} label="1" bold />
            </div>
          </div>
          <div className="col-span-3 grid grid-rows-[auto_1fr]">
            <div className="col-span-3">
              <HeaderStrip tone="black">Ville</HeaderStrip>
            </div>
            <div className="grid grid-cols-3">
              <div className="border-r border-slate-300 p-1.5">
                <Box checked={d("pharmacien_ville")} label={<b>2.1</b>} />{" "}
                <span className="underline">Produit(s) à perfuser</span> :
                <div className="italic text-slate-600">
                  pharmacien d'officine ou hospitalier
                </div>
              </div>
              <div className="border-r border-slate-300 p-1.5">
                <Box checked={d("prestataire")} label={<b>2.2</b>} />{" "}
                <span className="underline">
                  Prestation(s) et dispositifs médicaux
                </span>{" "}
                :
                <div className="italic text-slate-600">
                  prestataire ou pharmacien d'officine
                </div>
              </div>
              <div className="p-1.5">
                <Box checked={d("ide_liberal")} label={<b>2.3</b>} />{" "}
                <span className="underline">Copie pour information</span> :
                <div className="italic text-slate-600">
                  infirmier libéral en charge des soins
                </div>
              </div>
            </div>
          </div>
          <div className="border-l border-slate-900">
            <HeaderStrip tone="black">Hôpital (HAD)</HeaderStrip>
            <div className="p-1.5">
              <Box checked={d("had")} label={<b>3</b>} />
              <div className="italic text-slate-600">
                Hospitalisation à domicile (HAD)
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Mentions réglementaires */}
      <ul className="space-y-0.5 px-1 text-[9px] leading-tight text-slate-700">
        <li>
          ☒ Pour une perfusion « <b>en ville</b> », 4 exemplaires du formulaire
          sont édités et signés avec la coche de la case du destinataire
          correspondant (cf. 1, 2.1, 2.2 et 2.3 ci-dessus). Si la perfusion
          s'opère dans le cadre de l'HAD, 2 exemplaires sont édités et signés
          avec la coche du destinataire correspondant (cf. 1 et 3 ci-dessus).
        </li>
        <li>
          ☒ Un patient qui nécessite des soins complexes et multidisciplinaires
          relève exclusivement de l'hospitalisation à domicile (HAD).
        </li>
        <li>
          ☒ Une chimiothérapie réalisée avec l'appui d'un prestataire doit se
          faire conformément aux dispositions de l'arrêté du 20.12.2004 fixant
          les conditions d'utilisation des anticancéreux injectables inscrits
          sur la liste « rétrocession » prévue à l'article L 5126-4 du code de
          la santé publique.
        </li>
      </ul>

      {/* Produits */}
      {produits.map((p, idx) => (
        <ProduitBloc key={idx} index={idx + 1} produit={p} />
      ))}

      {/* Commentaire prescripteur + autres cures */}
      <div className="grid grid-cols-2 gap-1.5">
        <div className="flex border border-slate-900">
          <BandeauVertical tone="olive">Commentaire prescripteur</BandeauVertical>
          <div className="min-h-[110px] flex-1 whitespace-pre-wrap p-1.5">
            {commentaire ?? ""}
          </div>
        </div>
        <div className="flex border border-slate-900">
          <BandeauVertical tone="olive">Autre cure(s) de PERF ou NPAD</BandeauVertical>
          <div className="flex-1 space-y-1 p-1.5">
            <p className="font-semibold">
              À la connaissance du prescripteur, le patient a-t-il bénéficié
              « en ville » d'une cure de perfusion à domicile ou de nutrition
              parentérale à domicile (NPAD) dans les 26 dernières semaines ?
            </p>
            <div className="flex gap-6">
              <Box
                checked={metadata.curePerfNpad?.beneficie26Semaines === true}
                label="Oui"
              />
              <Box
                checked={metadata.curePerfNpad?.beneficie26Semaines === false}
                label="Non"
              />
            </div>
            <p className="text-[9px] leading-tight text-slate-600">
              Si oui, si la (ou les) présente(s) perfusion(s) s'opère(-nt) « en
              ville », un forfait dit de seconde installation pourra être pris
              en charge dans la limite d'un forfait de seconde installation par
              forfait de première installation, sauf proximité immédiate de
              l'installation antérieure.
            </p>
            <p className="pt-1 font-semibold">
              Le patient a-t-il une cure de perfusion à domicile ou de
              nutrition parentérale à domicile en cours « en ville » ?
            </p>
            <div className="flex gap-6">
              <Box
                checked={metadata.curePerfNpad?.cureEnCours === true}
                label="Oui"
              />
              <Box
                checked={metadata.curePerfNpad?.cureEnCours === false}
                label="Non"
              />
            </div>
            <p className="text-[9px] leading-tight text-slate-600">
              Si oui, si la (ou les) présente(s) perfusion(s) s'opère(-nt) « en
              ville », le forfait d'accessoires et de consommables prendra en
              compte l'ensemble des perfusions réalisées en fonction du mode
              d'administration.
            </p>
          </div>
        </div>
      </div>

      {/* Pied — renvoi + signature */}
      <div className="grid grid-cols-2 items-end gap-1.5">
        <p className="text-center text-[10px] underline">
          Si d'autres cures de produits sont prescrites,
          <br />
          compléter par un ou d'autres formulaires.
        </p>
        <div className="flex min-h-[60px] border border-slate-900">
          <div className={`flex items-start px-1.5 py-1 text-[10px] font-bold uppercase ${"bg-slate-900 text-white"}`}>
            Signature :
          </div>
          <div className="flex flex-1 items-center justify-center p-1.5">
            {ordonnance.status === "signed" && ordonnance.signer ? (
              <div className="text-center">
                <div className="font-semibold">
                  {ordonnance.signer.civilite} {ordonnance.signer.prenom}{" "}
                  {ordonnance.signer.nom}
                </div>
                <div className="text-[10px] text-slate-500">
                  Signée le {fmtDate(ordonnance.signedAt)}
                </div>
                <div className="text-[10px] font-medium text-emerald-700">
                  ✓ Signature électronique apposée
                </div>
              </div>
            ) : (
              <span className="text-[10px] italic text-slate-400">
                [En attente de signature]
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function ProduitBloc({
  index,
  produit,
}: {
  index: number;
  produit: PerfadomProduit | null;
}) {
  const p = produit;
  const isVC = p?.voieAbord.startsWith("vc_") ?? false;
  const isSystemeActif =
    p?.modeAdmin === "systeme_actif_ambulatoire" ||
    p?.modeAdmin === "systeme_actif_fixe";

  return (
    <div>
      {index === 2 && (
        <p className="px-1 pb-0.5 text-[9px] italic underline">
          Est défini ci-dessous la cure d'un autre produit à perfuser, ou le
          nouveau cycle de cure d'un produit déjà renseigné :
        </p>
      )}
      <div className="flex border border-slate-900">
        <BandeauVertical>{`Produit à perfuser n°${index}`}</BandeauVertical>
        <div className="grid flex-1 grid-cols-[minmax(0,1fr)_190px_210px]">
          {/* Colonne principale */}
          <div className="flex flex-col border-r border-slate-900">
            <div className="flex-1 p-1.5">
              <p>
                Dénomination du produit - dosage (concentration), posologie
                (débit en ml/h ou mg/h), solvant, … :
              </p>
              <p className="text-[9px] italic leading-tight text-slate-500">
                (un médicament réservé à l'usage hospitalier et non inscrit à
                la liste dite « rétrocession » ne peut être administré à
                domicile que dans le cadre d'une HAD)
              </p>
              <p className="min-h-[30px] pt-1 text-[13px] font-bold">
                {p?.denomination ?? " "}
              </p>
            </div>
            <div className="border-t border-slate-300 p-1.5">
              Durée d'administration d'une perfusion :{" "}
              <Dotted value={p?.dureeAdminHeures ?? undefined} /> heure(s) et{" "}
              <Dotted value={p?.dureeAdminMinutes ?? undefined} /> minutes
            </div>
            <div className="grid grid-cols-2 border-t border-slate-300">
              <div className="border-r border-slate-300 p-1.5">
                Nombre total de perfusions :{" "}
                <Dotted value={p?.nbPerfusionsTotal} />
              </div>
              <div className="flex items-center gap-2 p-1.5">
                <span>
                  Fréquence de la ou des perfusions :{" "}
                  <Dotted value={p?.frequenceParJour} /> par…
                </span>
                <span className="flex flex-col gap-0.5">
                  <Box checked={p != null} label="jour" />
                  <Box checked={false} label="semaine" />
                  <Box checked={false} label="mois" />
                </span>
              </div>
            </div>
            <div className="grid grid-cols-3 border-t border-slate-300">
              <div className="border-r border-slate-300 p-1.5">
                Date de début de la cure :
                <div>
                  <Dotted
                    value={
                      p ? fmtDate(p.dateDebutCure, { dateOnly: true }) : undefined
                    }
                  />
                </div>
              </div>
              <div className="border-r border-slate-300 p-1.5">
                Date de fin de la cure : <span className="text-slate-500">ou</span>
                <div>
                  <Dotted
                    value={
                      p ? addDays(p.dateDebutCure, p.dureeCureJours) : undefined
                    }
                  />
                </div>
              </div>
              <div className="p-1.5">
                Durée de la cure :
                <div>
                  <Dotted value={p?.dureeCureJours} /> jours
                </div>
              </div>
            </div>
          </div>

          {/* Voie d'abord */}
          <div className="flex flex-col border-r border-slate-900">
            <HeaderStrip>Voie d'abord</HeaderStrip>
            <div className="flex-1 space-y-1 p-1.5">
              <div className={isVC ? "font-semibold" : undefined}>
                Veineuse centrale (VC) :
              </div>
              <div className="ml-3 flex flex-col gap-1">
                <Box
                  checked={p?.voieAbord === "vc_chambre_implantable"}
                  label="chambre implantable"
                />
                <Box
                  checked={p?.voieAbord === "vc_catheter_central"}
                  label="cathéter central"
                />
                <Box
                  checked={p?.voieAbord === "vc_picc"}
                  label="cathéter central à insertion périphérique"
                />
              </div>
              <div>
                <Box checked={p?.voieAbord === "peri_nerveuse"} label="Péri-nerveuse" />
              </div>
              <div>
                <Box
                  checked={p?.voieAbord === "v_peripherique"}
                  label="Veineuse périphérique"
                />
              </div>
              <div>
                <Box checked={p?.voieAbord === "sous_cutanee"} label="Sous-cutanée" />
              </div>
              <div className="border-t border-slate-300 pt-1">
                Entretien Intercure :
                <div className="ml-3 mt-0.5 flex flex-col gap-1">
                  <Box
                    checked={p?.entretienIntercure === "vc_sauf_picc"}
                    label="VC sauf PICC LINE"
                  />
                  <Box
                    checked={p?.entretienIntercure === "picc"}
                    label={ENTRETIEN_LABEL.picc}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Mode d'administration */}
          <div className="flex flex-col">
            <HeaderStrip>Mode d'administration</HeaderStrip>
            <div className="flex flex-1 flex-col gap-1 p-1.5">
              <Box checked={p?.modeAdmin === "gravite"} label="Gravité" />
              <Box checked={p?.modeAdmin === "diffuseur"} label="Diffuseur" />
              <span className={isSystemeActif ? "font-semibold" : undefined}>
                Système actif électrique
              </span>
              <div className="ml-3 flex flex-col gap-1">
                <Box
                  checked={p?.modeAdmin === "systeme_actif_ambulatoire"}
                  label="ambulatoire"
                />
                <Box
                  checked={p?.modeAdmin === "systeme_actif_fixe"}
                  label="fixe"
                />
              </div>
              <div>
                En cas de{" "}
                <span className="underline">
                  remplissage sous l'égide d'un établissement de santé
                </span>
                , cocher cette case :{" "}
                <Box checked={p?.remplissageEtablissement === true} />
              </div>
              <div>
                <Box
                  checked={p?.transfuseur === true}
                  label="Transfuseur (transfusion de produits sanguins labiles en éts de santé de transfusion sanguine)"
                />
              </div>
              <div className={`mt-auto -m-1.5 p-1.5 ${OLIVE}`}>
                Si le traitement est à perfuser <b>SEUL</b>, cocher la case :{" "}
                <Box checked={p?.perfuserSeul === true} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
