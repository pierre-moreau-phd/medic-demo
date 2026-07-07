import Link from "next/link";
import { prisma } from "@/lib/db";
import { initiales, userDisplayName } from "@/lib/patient-ui";

export const dynamic = "force-dynamic";

export default async function MedecinsPage() {
  const medecins = await prisma.user.findMany({
    where: { role: "medecin" },
    include: {
      etablissement: true,
      secretaires: true,
      _count: {
        select: {
          patientsTraites: true,
          ordonnancesSignees: { where: { status: "pending_signature" } },
        },
      },
    },
    orderBy: { nom: "asc" },
  });

  return (
    <main className="mx-auto max-w-5xl px-4 py-6">
      <h1 className="font-display text-2xl font-semibold tracking-tight">
        Médecins
      </h1>
      <p className="text-xs text-slate-500">
        {medecins.length} praticien{medecins.length > 1 ? "s" : ""}
      </p>

      <div className="rise-stagger mt-4 grid gap-3 sm:grid-cols-2">
        {medecins.map((m) => (
          <Link
            key={m.id}
            href={`/medecins/${m.id}`}
            className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition-colors hover:bg-brand-50/40"
          >
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-700 text-sm font-semibold text-white">
                {initiales(m.prenom, m.nom)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-display text-[15px] font-semibold">
                  {userDisplayName(m)}
                </p>
                <p className="text-xs text-slate-500">
                  {m.specialite ?? "—"}
                  {m.etablissement
                    ? ` · ${m.etablissement.raisonSociale}`
                    : ""}
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-600">
                    {m._count.patientsTraites} patient
                    {m._count.patientsTraites > 1 ? "s" : ""}
                  </span>
                  {m._count.ordonnancesSignees > 0 && (
                    <span className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 font-medium text-amber-800">
                      {m._count.ordonnancesSignees} à signer
                    </span>
                  )}
                  {m.secretaires.length > 0 && (
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-600">
                      {m.secretaires.length} secrétaire
                      {m.secretaires.length > 1 ? "s" : ""}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </main>
  );
}
