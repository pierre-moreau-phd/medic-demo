import Link from "next/link";
import { prisma } from "@/lib/db";
import { Input } from "@/components/ui/input";
import { age, formatDate, initiales, userDisplayName } from "@/lib/patient-ui";

export const dynamic = "force-dynamic";

export default async function PatientsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; retard?: string }>;
}) {
  const { q: rawQ, retard } = await searchParams;
  const q = rawQ?.trim() ?? "";
  const filtreRetard = retard === "1";

  const patients = await prisma.patient.findMany({
    where: {
      archivedAt: null,
      ...(q
        ? {
            OR: [
              { nom: { contains: q } },
              { prenom: { contains: q } },
              { ville: { contains: q } },
            ],
          }
        : {}),
      ...(filtreRetard
        ? {
            suiviRdvs: {
              some: { status: "planned", dueAt: { lt: new Date() } },
            },
          }
        : {}),
    },
    include: {
      medecinTraitant: true,
      _count: {
        select: {
          ordonnances: true,
          suiviRdvs: {
            where: { status: "planned", dueAt: { lt: new Date() } },
          },
        },
      },
    },
    orderBy: [{ nom: "asc" }, { prenom: "asc" }],
  });

  return (
    <main className="mx-auto max-w-5xl px-4 py-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">
            Patients
          </h1>
          <div className="mt-0.5 flex flex-wrap items-center gap-2">
            <p className="text-xs text-slate-500">
              {patients.length} dossier{patients.length > 1 ? "s" : ""}
              {q ? ` — recherche « ${q} »` : ""}
            </p>
            <Link
              href={
                filtreRetard
                  ? `/patients${q ? `?q=${encodeURIComponent(q)}` : ""}`
                  : `/patients?${q ? `q=${encodeURIComponent(q)}&` : ""}retard=1`
              }
              className={
                filtreRetard
                  ? "rounded-full bg-red-600 px-2.5 py-0.5 text-[11px] font-semibold text-white hover:bg-red-700"
                  : "rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-[11px] font-medium text-red-700 hover:bg-red-100"
              }
            >
              {filtreRetard ? "✕ Suivis en retard" : "Suivis en retard"}
            </Link>
          </div>
        </div>
        <form className="w-full sm:w-80" role="search">
          <Input
            name="q"
            defaultValue={q}
            placeholder="Rechercher un nom, prénom, ville…"
            aria-label="Rechercher un patient"
            className="rounded-full px-4"
          />
        </form>
      </div>

      <div className="rise-in mt-4 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="hidden md:grid grid-cols-[minmax(0,1.5fr)_130px_minmax(0,0.7fr)_minmax(0,1fr)_70px] gap-3 border-b border-slate-200 bg-slate-50 px-4 py-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
          <span>Patient</span>
          <span>Naissance</span>
          <span>Ville</span>
          <span>Médecin traitant</span>
          <span className="text-right">Ord.</span>
        </div>
        {patients.map((p) => (
          <Link
            key={p.id}
            href={`/patients/${p.id}`}
            className="grid grid-cols-1 gap-1 border-t border-slate-100 px-4 py-2.5 transition-colors first:border-t-0 hover:bg-brand-50/50 md:grid-cols-[minmax(0,1.5fr)_130px_minmax(0,0.7fr)_minmax(0,1fr)_70px] md:items-center md:gap-3"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-100 text-xs font-semibold text-brand-900">
                {initiales(p.prenom, p.nom)}
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm font-medium">
                    {p.nom} {p.prenom}
                  </span>
                  {p._count.suiviRdvs > 0 && (
                    <span className="rounded border border-red-200 bg-red-50 px-1.5 py-0.5 text-[10px] font-semibold text-red-700">
                      {p._count.suiviRdvs} suivi
                      {p._count.suiviRdvs > 1 ? "s" : ""} en retard
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-slate-500">
                  {p.civilite}
                  {p.numeroSecuFictif ? ` · ${p.numeroSecuFictif}` : ""}
                </div>
              </div>
            </div>
            <div className="text-xs tabular-nums text-slate-600">
              {formatDate(p.dateNaissance)}{" "}
              <span className="text-slate-400">
                ({age(p.dateNaissance)} ans)
              </span>
            </div>
            <div className="text-xs text-slate-600">{p.ville ?? "—"}</div>
            <div className="truncate text-xs text-slate-600">
              {userDisplayName(p.medecinTraitant)}
            </div>
            <div className="text-xs tabular-nums text-slate-600 md:text-right">
              {p._count.ordonnances}
            </div>
          </Link>
        ))}
        {patients.length === 0 && (
          <p className="px-4 py-8 text-center text-sm text-slate-500">
            Aucun patient ne correspond à « {q} ».
          </p>
        )}
      </div>
    </main>
  );
}
