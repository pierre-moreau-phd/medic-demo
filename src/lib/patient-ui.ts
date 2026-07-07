// Libellés, styles et formatteurs partagés entre les fiches (patients,
// médecins) et les panneaux de la démo.

export const ORDONNANCE_STATUS_STYLES: Record<string, string> = {
  draft: "bg-slate-100 text-slate-700 border-slate-200",
  pending_signature: "bg-amber-100 text-amber-800 border-amber-200",
  signed: "bg-emerald-100 text-emerald-800 border-emerald-200",
  rejected: "bg-red-100 text-red-800 border-red-200",
};

export const ORDONNANCE_STATUS_LABEL: Record<string, string> = {
  draft: "Brouillon",
  pending_signature: "En attente",
  signed: "Signée",
  rejected: "Rejetée",
};

export const ORDONNANCE_TYPE_LABEL: Record<string, string> = {
  standard: "Standard",
  perfadom: "PERFADOM",
  oah: "OAH",
};

export const ROLE_LABEL: Record<string, string> = {
  medecin: "Médecin",
  ide: "IDE",
  psad_admin: "PSAD",
  secretaire: "Secrétariat",
};

const dateFmt = new Intl.DateTimeFormat("fr-FR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});
const dateTimeFmt = new Intl.DateTimeFormat("fr-FR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export const formatDate = (d: Date | string) => dateFmt.format(new Date(d));
export const formatDateTime = (d: Date | string) =>
  dateTimeFmt.format(new Date(d));

export function age(dateNaissance: Date | string): number {
  const dn = new Date(dateNaissance);
  const now = new Date();
  let a = now.getFullYear() - dn.getFullYear();
  const m = now.getMonth() - dn.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < dn.getDate())) a--;
  return a;
}

export const initiales = (prenom: string, nom: string) =>
  `${prenom[0] ?? ""}${nom[0] ?? ""}`.toUpperCase();

export const userDisplayName = (
  u: { civilite: string; prenom: string; nom: string } | null | undefined,
) => (u ? `${u.civilite} ${u.prenom} ${u.nom}` : "—");
