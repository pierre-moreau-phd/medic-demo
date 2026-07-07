import Link from "next/link";
import { notFound } from "next/navigation";
import { Sparkles } from "lucide-react";
import { prisma } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  ORDONNANCE_STATUS_LABEL,
  ORDONNANCE_STATUS_STYLES,
  age,
  formatDate,
  initiales,
  userDisplayName,
} from "@/lib/patient-ui";

export const dynamic = "force-dynamic";

export default async function MedecinPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const medecin = await prisma.user.findUnique({
    where: { id },
    include: {
      etablissement: true,
      secretaires: true,
      patientsTraites: {
        where: { archivedAt: null },
        orderBy: [{ nom: "asc" }, { prenom: "asc" }],
        include: { _count: { select: { ordonnances: true } } },
      },
      ordonnancesSignees: {
        where: { status: "pending_signature" },
        orderBy: { createdAt: "asc" },
        include: { patient: true, demandeur: true },
      },
    },
  });
  if (!medecin || medecin.role !== "medecin") notFound();

  return (
    <main className="mx-auto max-w-5xl px-4 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/medecins"
          className="text-xs text-slate-500 hover:text-slate-800"
        >
          ← Tous les médecins
        </Link>
        <Button asChild size="sm" variant="outline">
          <Link
            href={`/?q=${encodeURIComponent(`Concernant le ${medecin.civilite} ${medecin.prenom} ${medecin.nom} : `)}`}
          >
            <Sparkles className="h-3.5 w-3.5 text-brand-700" />
            Demander à l'assistant
          </Link>
        </Button>
      </div>

      {/* En-tête */}
      <div className="rise-in mt-3 rounded-xl border border-slate-200 border-l-4 border-l-brand-600 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-start gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-700 text-base font-semibold text-white">
            {initiales(medecin.prenom, medecin.nom)}
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-xl font-semibold tracking-tight">
              {userDisplayName(medecin)}
            </h1>
            <p className="text-xs text-slate-500">
              {medecin.specialite ?? "Médecin"}
              {medecin.rppsFictif ? ` · RPPS ${medecin.rppsFictif}` : ""}
            </p>
            <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-1.5 text-xs sm:grid-cols-2">
              <Info label="Téléphone">{medecin.telephone ?? "—"}</Info>
              <Info label="E-mail">{medecin.email}</Info>
              <Info label="Adresse">
                {medecin.adresse
                  ? `${medecin.adresse}, ${medecin.codePostal ?? ""} ${medecin.ville ?? ""}`
                  : "—"}
              </Info>
              <Info label="Établissement">
                {medecin.etablissement
                  ? `${medecin.etablissement.raisonSociale}${medecin.etablissement.telephone ? ` · ${medecin.etablissement.telephone}` : ""}`
                  : "—"}
              </Info>
            </dl>
          </div>
        </div>
      </div>

      {/* Secrétariat */}
      <section className="mt-5">
        <h2 className="text-xs font-bold uppercase tracking-wider text-brand-800">
          Secrétariat ({medecin.secretaires.length})
        </h2>
        {medecin.secretaires.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">
            Aucune secrétaire rattachée.
          </p>
        ) : (
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {medecin.secretaires.map((s) => (
              <div
                key={s.id}
                className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white p-3"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600">
                  {initiales(s.prenom, s.nom)}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-medium">{userDisplayName(s)}</p>
                  <p className="truncate text-[11px] text-slate-500">
                    {[s.telephone, s.email].filter(Boolean).join(" · ") || "—"}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Ordonnances en attente de signature */}
      <section className="mt-5">
        <h2 className="text-xs font-bold uppercase tracking-wider text-brand-800">
          En attente de sa signature ({medecin.ordonnancesSignees.length})
        </h2>
        {medecin.ordonnancesSignees.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">
            Aucune ordonnance en attente.
          </p>
        ) : (
          <div className="mt-2 space-y-2">
            {medecin.ordonnancesSignees.map((o) => (
              <Link
                key={o.id}
                href={`/patients/${o.patientId}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50/50 px-3 py-2.5 transition-colors hover:bg-amber-50"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium">
                    {o.patient.civilite} {o.patient.prenom} {o.patient.nom}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {o.motif ?? "Sans motif"} · demandée par{" "}
                    {userDisplayName(o.demandeur)} le {formatDate(o.createdAt)}
                  </p>
                </div>
                <span
                  className={cn(
                    "rounded border px-1.5 py-0.5 text-[10px] font-semibold",
                    ORDONNANCE_STATUS_STYLES.pending_signature,
                  )}
                >
                  {ORDONNANCE_STATUS_LABEL.pending_signature}
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Patients rattachés */}
      <section className="mt-5">
        <h2 className="text-xs font-bold uppercase tracking-wider text-brand-800">
          Patients rattachés ({medecin.patientsTraites.length})
        </h2>
        {medecin.patientsTraites.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">Aucun patient rattaché.</p>
        ) : (
          <div className="mt-2 overflow-hidden rounded-lg border border-slate-200 bg-white">
            {medecin.patientsTraites.map((p) => (
              <Link
                key={p.id}
                href={`/patients/${p.id}`}
                className="flex items-center justify-between gap-3 border-t border-slate-100 px-4 py-2.5 transition-colors first:border-t-0 hover:bg-brand-50/50"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-100 text-[11px] font-semibold text-brand-900">
                    {initiales(p.prenom, p.nom)}
                  </span>
                  <span className="truncate text-sm">
                    {p.nom} {p.prenom}
                    <span className="ml-2 text-xs text-slate-400">
                      {age(p.dateNaissance)} ans
                      {p.ville ? ` · ${p.ville}` : ""}
                    </span>
                  </span>
                </div>
                <span className="shrink-0 text-xs tabular-nums text-slate-500">
                  {p._count.ordonnances} ord.
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

function Info({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-w-0 gap-1.5">
      <dt className="shrink-0 text-slate-400">{label} :</dt>
      <dd className="min-w-0 text-slate-700">{children}</dd>
    </div>
  );
}
