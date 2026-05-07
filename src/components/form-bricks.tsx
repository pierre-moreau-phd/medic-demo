// Briques visuelles partagées entre PerfadomFormView et OahFormView
// (cases à cocher, champs avec label, blocs encadrés).

import type { ReactNode } from "react";

export function Box({
  checked,
  label,
}: {
  checked: boolean;
  label: ReactNode;
}) {
  return (
    <span className="inline-flex items-baseline gap-1">
      <span className="font-mono text-base leading-none">
        {checked ? "☒" : "☐"}
      </span>
      <span>{label}</span>
    </span>
  );
}

export function Field({
  label,
  value,
  inline = false,
}: {
  label: string;
  value: ReactNode;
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

export function FormBox({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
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

export function fmtDate(
  iso: string | null | undefined,
  opts?: { dateOnly?: boolean },
): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (opts?.dateOnly) return d.toLocaleDateString("fr-FR");
  return d.toLocaleString("fr-FR", {
    dateStyle: "short",
    timeStyle: "short",
  });
}
