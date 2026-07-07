import Link from "next/link";
import { notFound } from "next/navigation";
import { Sparkles } from "lucide-react";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  ORDONNANCE_STATUS_LABEL,
  ORDONNANCE_STATUS_STYLES,
  ORDONNANCE_TYPE_LABEL,
  ROLE_LABEL,
  age,
  formatDate,
  formatDateTime,
  initiales,
  userDisplayName,
} from "@/lib/patient-ui";
import type { PrescripteurInfo } from "@/components/OrdonnanceClassiqueView";
import { PatientTabs } from "./patient-tabs";
import { OrdonnanceFormButton } from "./ordonnance-form-button";
import { MergeDialog, type MergeCandidate } from "./merge-dialog";
import {
  CommentaireForm,
  ConstanteForm,
  SuiviDoneButton,
  SuiviRdvForm,
  type SoignantOption,
} from "./forms";

export const dynamic = "force-dynamic";

type OrdonnanceFull = Prisma.OrdonnanceGetPayload<{
  include: {
    demandeur: { include: { etablissement: true } };
    signer: { include: { etablissement: true } };
    items: { include: { machine: true; medication: true } };
  };
}>;
type ConstanteFull = Prisma.ConstanteGetPayload<{
  include: { mesurePar: true };
}>;
type SuiviFull = Prisma.SuiviRdvGetPayload<{ include: { assigne: true } }>;

// Le prescripteur d'une ordonnance = le médecin signataire, sinon le
// demandeur s'il est lui-même médecin (brouillon d'un médecin).
function resolvePrescripteur(o: OrdonnanceFull): PrescripteurInfo {
  const u =
    o.signer?.role === "medecin"
      ? o.signer
      : o.demandeur.role === "medecin"
        ? o.demandeur
        : null;
  if (!u) return null;
  return {
    civilite: u.civilite,
    nom: u.nom,
    prenom: u.prenom,
    specialite: u.specialite,
    rpps: u.rppsFictif,
    telephone: u.telephone,
    etablissement: u.etablissement
      ? {
          raisonSociale: u.etablissement.raisonSociale,
          adresse: u.etablissement.adresse,
          ville: u.etablissement.ville,
          codePostal: u.etablissement.codePostal,
          finess: u.etablissement.finess,
        }
      : null,
  };
}

export default async function PatientPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [patient, soignantsRaw] = await Promise.all([
    prisma.patient.findUnique({
      where: { id },
      include: {
        medecinTraitant: true,
        ordonnances: {
          orderBy: { createdAt: "desc" },
          include: {
            demandeur: { include: { etablissement: true } },
            signer: { include: { etablissement: true } },
            items: { include: { machine: true, medication: true } },
          },
        },
        constantes: {
          orderBy: { mesureLe: "desc" },
          include: { mesurePar: true },
        },
        commentaires: {
          orderBy: { createdAt: "desc" },
          include: { auteur: true },
        },
        suiviRdvs: {
          orderBy: { dueAt: "asc" },
          include: { assigne: true },
        },
      },
    }),
    prisma.user.findMany({
      where: { role: { in: ["ide", "medecin"] } },
      orderBy: [{ role: "asc" }, { nom: "asc" }],
    }),
  ]);
  if (!patient) notFound();

  const autresPatients = await prisma.patient.findMany({
    where: { archivedAt: null, id: { not: id } },
    select: {
      id: true,
      civilite: true,
      nom: true,
      prenom: true,
      dateNaissance: true,
      ville: true,
    },
    orderBy: [{ nom: "asc" }, { prenom: "asc" }],
  });
  const mergeCandidates: MergeCandidate[] = autresPatients
    .map((p) => ({
      id: p.id,
      label: `${p.nom} ${p.prenom} — ${formatDate(p.dateNaissance)}${p.ville ? ` · ${p.ville}` : ""}`,
      homonyme: p.nom.toLowerCase() === patient.nom.toLowerCase(),
    }))
    .sort((a, b) => Number(b.homonyme) - Number(a.homonyme));

  const soignants: SoignantOption[] = soignantsRaw.map((s) => ({
    id: s.id,
    label: `${userDisplayName(s)} (${ROLE_LABEL[s.role] ?? s.role})`,
  }));

  const now = new Date();
  const inSevenDays = new Date(now.getTime() + 7 * 24 * 3600 * 1000);
  const suiviPlanned = patient.suiviRdvs.filter((r) => r.status === "planned");
  const suiviEnRetard = suiviPlanned.filter((r) => r.dueAt < now);
  const suiviSemaine = suiviPlanned.filter(
    (r) => r.dueAt >= now && r.dueAt <= inSevenDays,
  );
  const suiviPlusTard = suiviPlanned.filter((r) => r.dueAt > inSevenDays);
  const suiviTermines = patient.suiviRdvs
    .filter((r) => r.status !== "planned")
    .sort((a, b) => b.dueAt.getTime() - a.dueAt.getTime());

  return (
    <main className="mx-auto max-w-5xl px-4 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/patients"
          className="text-xs text-slate-500 hover:text-slate-800"
        >
          ← Tous les patients
        </Link>
        <div className="flex items-center gap-2">
          <Button asChild size="sm" variant="outline">
            <Link
              href={`/?q=${encodeURIComponent(`Concernant ${patient.civilite} ${patient.prenom} ${patient.nom} : `)}`}
            >
              <Sparkles className="h-3.5 w-3.5 text-brand-700" />
              Demander à l'assistant
            </Link>
          </Button>
          <MergeDialog
            patientId={patient.id}
            patientLabel={`${patient.prenom} ${patient.nom}`}
            candidates={mergeCandidates}
          />
        </div>
      </div>

      {/* En-tête identité */}
      <div className="rise-in mt-3 rounded-xl border border-slate-200 border-l-4 border-l-brand-600 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-start gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-700 text-base font-semibold text-white">
            {initiales(patient.prenom, patient.nom)}
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-xl font-semibold tracking-tight">
              {patient.civilite} {patient.prenom} {patient.nom}
            </h1>
            <p className="text-xs text-slate-500">
              {patient.civilite === "M." ? "Né" : "Née"} le{" "}
              {formatDate(patient.dateNaissance)} ({age(patient.dateNaissance)}{" "}
              ans)
              {patient.groupeSanguin ? ` · ${patient.groupeSanguin}` : ""}
              {patient.numeroSecuFictif
                ? ` · n° SS ${patient.numeroSecuFictif}`
                : ""}
            </p>
            <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-1.5 text-xs sm:grid-cols-2 lg:grid-cols-3">
              <InfoRow label="Téléphone">
                {patient.telephoneMobile ?? patient.telephoneFixe ?? "—"}
              </InfoRow>
              <InfoRow label="E-mail">{patient.email ?? "—"}</InfoRow>
              <InfoRow label="Adresse">
                {patient.adresse
                  ? `${patient.adresse}, ${patient.codePostal ?? ""} ${patient.ville ?? ""}`
                  : (patient.ville ?? "—")}
              </InfoRow>
              <InfoRow label="Médecin traitant">
                {patient.medecinTraitant ? (
                  <Link
                    href={`/medecins/${patient.medecinTraitant.id}`}
                    className="font-medium text-brand-800 underline decoration-brand-100 underline-offset-2 hover:decoration-brand-700"
                  >
                    {userDisplayName(patient.medecinTraitant)}
                  </Link>
                ) : (
                  "—"
                )}
              </InfoRow>
            </dl>
          </div>
        </div>
      </div>

      <PatientTabs
        counts={{
          ordonnances: patient.ordonnances.length,
          constantes: patient.constantes.length,
          suivi: suiviPlanned.length,
          commentaires: patient.commentaires.length,
        }}
        alertes={suiviEnRetard.length}
        ordonnances={
          <OrdonnancesSection
            ordonnances={patient.ordonnances}
            patientIdentity={{
              civilite: patient.civilite,
              nom: patient.nom,
              prenom: patient.prenom,
              dateNaissance: patient.dateNaissance.toISOString(),
            }}
          />
        }
        constantes={
          <div className="space-y-4">
            <DernieresConstantes constantes={patient.constantes} />
            <ConstanteForm patientId={patient.id} soignants={soignants} />
            <ConstantesTable constantes={patient.constantes} />
          </div>
        }
        suivi={
          <div className="space-y-4">
            <SuiviRdvForm patientId={patient.id} soignants={soignants} />
            <SuiviSection
              patientId={patient.id}
              enRetard={suiviEnRetard}
              semaine={suiviSemaine}
              plusTard={suiviPlusTard}
              termines={suiviTermines}
            />
          </div>
        }
        commentaires={
          <div className="space-y-4">
            <CommentaireForm patientId={patient.id} soignants={soignants} />
            <CommentairesList commentaires={patient.commentaires} />
          </div>
        }
      />
    </main>
  );
}

function InfoRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-w-0 gap-1.5">
      <dt className="shrink-0 text-slate-400">{label} :</dt>
      <dd className="min-w-0 truncate text-slate-700">{children}</dd>
    </div>
  );
}

// --- Ordonnances ---

function OrdonnancesSection({
  ordonnances,
  patientIdentity,
}: {
  ordonnances: OrdonnanceFull[];
  patientIdentity: {
    civilite: string;
    nom: string;
    prenom: string;
    dateNaissance: string;
  };
}) {
  if (ordonnances.length === 0) {
    return <EmptyState>Aucune ordonnance pour ce patient.</EmptyState>;
  }
  return (
    <div className="rise-stagger space-y-3">
      {ordonnances.map((o) => (
        <div
          key={o.id}
          className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs tabular-nums text-slate-500">
              {formatDate(o.createdAt)}
            </span>
            {o.type !== "standard" && (
              <span className="rounded border border-indigo-200 bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700">
                {ORDONNANCE_TYPE_LABEL[o.type] ?? o.type}
              </span>
            )}
            <span
              className={cn(
                "rounded border px-1.5 py-0.5 text-[10px] font-semibold",
                ORDONNANCE_STATUS_STYLES[o.status] ?? "bg-slate-100",
              )}
            >
              {ORDONNANCE_STATUS_LABEL[o.status] ?? o.status}
            </span>
          </div>
          {o.motif && <p className="mt-1.5 text-sm font-medium">{o.motif}</p>}
          {o.items.length > 0 && (
            <ul className="mt-2 space-y-1">
              {o.items.map((it) => (
                <li
                  key={it.id}
                  className="flex flex-wrap items-center gap-1.5 text-xs text-slate-600"
                >
                  <span
                    className={cn(
                      "rounded px-1.5 py-0.5 font-medium",
                      it.type === "machine"
                        ? "bg-blue-50 text-blue-700"
                        : "bg-purple-50 text-purple-700",
                    )}
                  >
                    {it.type === "machine"
                      ? (it.machine?.modele ?? "Matériel")
                      : (it.medication?.nomCommercial ?? "Médicament")}
                  </span>
                  {it.quantite > 1 && <span>× {it.quantite}</span>}
                  {it.dureeJours != null && <span>· {it.dureeJours} j</span>}
                  {it.posologie && <span>· {it.posologie}</span>}
                </li>
              ))}
            </ul>
          )}
          <p className="mt-2 text-[11px] text-slate-400">
            Demandée par {userDisplayName(o.demandeur)}
            {o.signer && (
              <>
                {" "}
                ·{" "}
                {o.status === "signed"
                  ? `signée par ${userDisplayName(o.signer)}${o.signedAt ? ` le ${formatDate(o.signedAt)}` : ""}`
                  : `à signer par ${userDisplayName(o.signer)}`}
              </>
            )}
          </p>
          <div className="mt-2.5">
            <OrdonnanceFormButton
              type={o.type}
              metadataJson={o.metadataJson}
              commentaire={o.motif ?? o.notes}
              prescripteur={resolvePrescripteur(o)}
              items={o.items.map((it) => ({
                type: it.type,
                quantite: it.quantite,
                dureeJours: it.dureeJours,
                posologie: it.posologie,
                notes: it.notes,
                machine: it.machine
                  ? {
                      modele: it.machine.modele,
                      marque: it.machine.marque,
                      type: it.machine.type,
                    }
                  : null,
                medication: it.medication
                  ? {
                      nomCommercial: it.medication.nomCommercial,
                      dci: it.medication.dci,
                      dosageDefault: it.medication.dosageDefault,
                      formeGalenique: it.medication.formeGalenique,
                    }
                  : null,
              }))}
              ordonnance={{
                id: o.id,
                status: o.status,
                createdAt: o.createdAt.toISOString(),
                signedAt: o.signedAt ? o.signedAt.toISOString() : null,
                motif: o.motif,
                notes: o.notes,
                patient: patientIdentity,
                signer: o.signer
                  ? {
                      civilite: o.signer.civilite,
                      nom: o.signer.nom,
                      prenom: o.signer.prenom,
                    }
                  : null,
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

// --- Constantes ---

const fmt1 = (n: number) =>
  Number.isInteger(n) ? String(n) : n.toFixed(1).replace(".", ",");

function latestValue(
  constantes: ConstanteFull[],
  pick: (c: ConstanteFull) => number | null,
): { value: number; date: Date } | null {
  for (const c of constantes) {
    const v = pick(c);
    if (v != null) return { value: v, date: c.mesureLe };
  }
  return null;
}

function DernieresConstantes({
  constantes,
}: {
  constantes: ConstanteFull[];
}) {
  const poids = latestValue(constantes, (c) => c.poidsKg);
  const taille = latestValue(constantes, (c) => c.tailleCm);
  const temp = latestValue(constantes, (c) => c.temperatureC);
  const fc = latestValue(constantes, (c) => c.frequenceCardiaque);
  const spo2 = latestValue(constantes, (c) => c.spo2);
  const tension = constantes.find(
    (c) => c.tensionSystolique != null && c.tensionDiastolique != null,
  );
  const imc =
    poids && taille
      ? poids.value / Math.pow(taille.value / 100, 2)
      : null;

  const tiles: Array<{ label: string; value: string; date?: Date } | null> = [
    poids && { label: "Poids", value: `${fmt1(poids.value)} kg`, date: poids.date },
    taille && {
      label: "Taille",
      value: `${fmt1(taille.value)} cm`,
      date: taille.date,
    },
    imc != null ? { label: "IMC", value: fmt1(Math.round(imc * 10) / 10) } : null,
    temp && {
      label: "Température",
      value: `${fmt1(temp.value)} °C`,
      date: temp.date,
    },
    tension
      ? {
          label: "Tension",
          value: `${tension.tensionSystolique}/${tension.tensionDiastolique} mmHg`,
          date: tension.mesureLe,
        }
      : null,
    fc && { label: "Fréq. card.", value: `${fc.value} bpm`, date: fc.date },
    spo2 && { label: "SpO₂", value: `${spo2.value} %`, date: spo2.date },
  ];
  const visible = tiles.filter(Boolean) as Array<{
    label: string;
    value: string;
    date?: Date;
  }>;
  if (visible.length === 0) return null;

  return (
    <div className="rise-stagger grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
      {visible.map((t) => (
        <div
          key={t.label}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-sm"
        >
          <p className="text-[10px] font-semibold uppercase tracking-wide text-brand-700/80">
            {t.label}
          </p>
          <p className="mt-0.5 font-display text-lg font-semibold tabular-nums text-slate-900">
            {t.value}
          </p>
          {t.date && (
            <p className="text-[10px] tabular-nums text-slate-400">
              {formatDate(t.date)}
            </p>
          )}
        </div>
      ))}
    </div>
  );
}

function ConstantesTable({ constantes }: { constantes: ConstanteFull[] }) {
  if (constantes.length === 0) {
    return <EmptyState>Aucune constante enregistrée.</EmptyState>;
  }
  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
      <table className="w-full min-w-[640px] text-left text-xs">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
            <th className="px-3 py-2 font-semibold">Date</th>
            <th className="px-3 py-2 font-semibold">Poids</th>
            <th className="px-3 py-2 font-semibold">Taille</th>
            <th className="px-3 py-2 font-semibold">Temp.</th>
            <th className="px-3 py-2 font-semibold">Tension</th>
            <th className="px-3 py-2 font-semibold">FC</th>
            <th className="px-3 py-2 font-semibold">SpO₂</th>
            <th className="px-3 py-2 font-semibold">Par</th>
            <th className="px-3 py-2 font-semibold">Note</th>
          </tr>
        </thead>
        <tbody>
          {constantes.map((c) => (
            <tr key={c.id} className="border-b border-slate-100 last:border-0">
              <td className="whitespace-nowrap px-3 py-2 tabular-nums text-slate-600">
                {formatDateTime(c.mesureLe)}
              </td>
              <td className="px-3 py-2 tabular-nums">
                {c.poidsKg != null ? `${fmt1(c.poidsKg)} kg` : "—"}
              </td>
              <td className="px-3 py-2 tabular-nums">
                {c.tailleCm != null ? `${fmt1(c.tailleCm)} cm` : "—"}
              </td>
              <td
                className={cn(
                  "px-3 py-2 tabular-nums",
                  c.temperatureC != null &&
                    c.temperatureC >= 38 &&
                    "font-semibold text-red-600",
                )}
              >
                {c.temperatureC != null ? `${fmt1(c.temperatureC)} °C` : "—"}
              </td>
              <td className="px-3 py-2 tabular-nums">
                {c.tensionSystolique != null && c.tensionDiastolique != null
                  ? `${c.tensionSystolique}/${c.tensionDiastolique}`
                  : "—"}
              </td>
              <td className="px-3 py-2 tabular-nums">
                {c.frequenceCardiaque ?? "—"}
              </td>
              <td
                className={cn(
                  "px-3 py-2 tabular-nums",
                  c.spo2 != null && c.spo2 < 90 && "font-semibold text-red-600",
                )}
              >
                {c.spo2 != null ? `${c.spo2} %` : "—"}
              </td>
              <td className="whitespace-nowrap px-3 py-2 text-slate-500">
                {c.mesurePar ? `${c.mesurePar.prenom} ${c.mesurePar.nom}` : "—"}
              </td>
              <td className="px-3 py-2 text-slate-500">{c.note ?? ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// --- Suivi (calendrier) ---

function SuiviSection({
  patientId,
  enRetard,
  semaine,
  plusTard,
  termines,
}: {
  patientId: string;
  enRetard: SuiviFull[];
  semaine: SuiviFull[];
  plusTard: SuiviFull[];
  termines: SuiviFull[];
}) {
  const vide =
    enRetard.length === 0 &&
    semaine.length === 0 &&
    plusTard.length === 0 &&
    termines.length === 0;
  if (vide) {
    return <EmptyState>Aucun RDV de suivi planifié.</EmptyState>;
  }
  return (
    <div className="space-y-4">
      {enRetard.length > 0 && (
        <SuiviGroup
          title="En retard"
          tone="red"
          rdvs={enRetard}
          patientId={patientId}
        />
      )}
      {semaine.length > 0 && (
        <SuiviGroup
          title="Cette semaine"
          tone="amber"
          rdvs={semaine}
          patientId={patientId}
        />
      )}
      {plusTard.length > 0 && (
        <SuiviGroup
          title="À venir"
          tone="slate"
          rdvs={plusTard}
          patientId={patientId}
        />
      )}
      {termines.length > 0 && (
        <SuiviGroup title="Effectués" tone="done" rdvs={termines} />
      )}
    </div>
  );
}

const SUIVI_TONES: Record<string, { box: string; title: string }> = {
  red: { box: "border-red-200 bg-red-50/50", title: "text-red-700" },
  amber: { box: "border-amber-200 bg-amber-50/50", title: "text-amber-700" },
  slate: { box: "border-slate-200 bg-white", title: "text-slate-500" },
  done: { box: "border-slate-200 bg-slate-50", title: "text-slate-400" },
};

function SuiviGroup({
  title,
  tone,
  rdvs,
  patientId,
}: {
  title: string;
  tone: keyof typeof SUIVI_TONES;
  rdvs: SuiviFull[];
  patientId?: string;
}) {
  const t = SUIVI_TONES[tone];
  return (
    <div className={cn("rounded-lg border p-3", t.box)}>
      <p
        className={cn(
          "text-[11px] font-semibold uppercase tracking-wide",
          t.title,
        )}
      >
        {title} ({rdvs.length})
      </p>
      <ul className="mt-2 space-y-2">
        {rdvs.map((r) => (
          <li
            key={r.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 bg-white px-3 py-2"
          >
            <div className="min-w-0">
              <p
                className={cn(
                  "text-sm",
                  r.status === "done" && "text-slate-400 line-through",
                )}
              >
                {r.motif}
              </p>
              <p className="text-[11px] tabular-nums text-slate-500">
                {formatDate(r.dueAt)}
                {r.assigne ? ` · ${userDisplayName(r.assigne)}` : ""}
                {r.status === "done" && r.doneAt
                  ? ` · fait le ${formatDate(r.doneAt)}`
                  : ""}
              </p>
            </div>
            {r.status === "planned" && patientId && (
              <SuiviDoneButton id={r.id} patientId={patientId} />
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

// --- Commentaires ---

function CommentairesList({
  commentaires,
}: {
  commentaires: Prisma.CommentaireGetPayload<{ include: { auteur: true } }>[];
}) {
  if (commentaires.length === 0) {
    return <EmptyState>Aucun commentaire.</EmptyState>;
  }
  return (
    <div className="space-y-2">
      {commentaires.map((c) => (
        <div
          key={c.id}
          className="rounded-lg border border-slate-200 bg-white p-3"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-100 text-[10px] font-semibold text-brand-900">
              {c.auteur ? initiales(c.auteur.prenom, c.auteur.nom) : "?"}
            </span>
            <span className="text-xs font-medium">
              {userDisplayName(c.auteur)}
            </span>
            {c.auteur && (
              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
                {ROLE_LABEL[c.auteur.role] ?? c.auteur.role}
              </span>
            )}
            <span className="text-[11px] tabular-nums text-slate-400">
              {formatDateTime(c.createdAt)}
            </span>
          </div>
          <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">
            {c.texte}
          </p>
        </div>
      ))}
    </div>
  );
}

function EmptyState({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-lg border border-dashed border-slate-200 bg-white px-4 py-8 text-center text-sm text-slate-500">
      {children}
    </p>
  );
}
