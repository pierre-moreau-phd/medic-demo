"use client";

import { useCallback, useEffect, useState } from "react";
import { parsePerfadomMetadata } from "@/lib/perfadom";
import { PerfadomModal } from "./PerfadomModal";

type Patient = {
  civilite: string;
  nom: string;
  prenom: string;
  dateNaissance: string;
};
type UserRef = {
  civilite: string;
  nom: string;
  prenom: string;
  role?: string;
};
type OrdonnanceItem = {
  id: string;
  type: "machine" | "medication";
  quantite: number;
  dureeJours: number | null;
  posologie: string | null;
  notes: string | null;
  machine: {
    type: string;
    modele: string;
    marque: string | null;
    taille: string | null;
  } | null;
  medication: {
    nomCommercial: string;
    dci: string;
    dosageDefault: string | null;
  } | null;
};
type Ordonnance = {
  id: string;
  status: "draft" | "pending_signature" | "signed" | "rejected" | string;
  type: "standard" | "perfadom" | string;
  metadataJson: string | null;
  motif: string | null;
  notes: string | null;
  createdAt: string;
  signedAt: string | null;
  patient: Patient;
  demandeur: UserRef;
  signer: UserRef | null;
  items: OrdonnanceItem[];
};
type Machine = {
  id: string;
  type: string;
  modele: string;
  marque: string | null;
  taille: string | null;
  description: string | null;
  stock: number;
};
type AuditEntry = {
  id: string;
  timestamp: string;
  tool: string;
  role: string | null;
  status: "success" | "error" | "denied" | string;
  errorMsg: string | null;
  user: UserRef | null;
};

type State = {
  ordonnances: Ordonnance[];
  machines: Machine[];
  audit: AuditEntry[];
};

const TABS = [
  { id: "ordonnances", label: "Ordonnances" },
  { id: "stock", label: "Stock" },
  { id: "audit", label: "Audit" },
] as const;
type TabId = (typeof TABS)[number]["id"];

export function SidePanel({ refreshKey }: { refreshKey: number }) {
  const [tab, setTab] = useState<TabId>("ordonnances");
  const [state, setState] = useState<State | null>(null);
  const [loading, setLoading] = useState(false);
  const [previousIds, setPreviousIds] = useState<{
    ordo: Set<string>;
    audit: Set<string>;
  }>({ ordo: new Set(), audit: new Set() });
  const [highlightIds, setHighlightIds] = useState<{
    ordo: Set<string>;
    audit: Set<string>;
  }>({ ordo: new Set(), audit: new Set() });

  const fetchState = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch("/api/state");
      const data: State = await r.json();
      setState((prev) => {
        if (prev) {
          // Detect new ones
          const newOrdo = new Set(
            data.ordonnances
              .filter((o) => !previousIds.ordo.has(o.id))
              .map((o) => o.id),
          );
          const newAudit = new Set(
            data.audit
              .filter((a) => !previousIds.audit.has(a.id))
              .map((a) => a.id),
          );
          setHighlightIds({ ordo: newOrdo, audit: newAudit });
          // Clear highlight after 3s
          setTimeout(() => {
            setHighlightIds({ ordo: new Set(), audit: new Set() });
          }, 3000);
        }
        return data;
      });
      setPreviousIds({
        ordo: new Set(data.ordonnances.map((o) => o.id)),
        audit: new Set(data.audit.map((a) => a.id)),
      });
    } finally {
      setLoading(false);
    }
  }, [previousIds]);

  useEffect(() => {
    void fetchState();
    // intentional: only on refreshKey change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshKey]);

  return (
    <div className="bg-white rounded-lg border border-slate-200 flex flex-col h-[calc(100vh-160px)] min-h-[400px]">
      {/* Tabs */}
      <div className="flex border-b border-slate-200">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`flex-1 text-xs font-medium py-2.5 transition relative ${
              tab === t.id
                ? "text-slate-900"
                : "text-slate-500 hover:text-slate-700"
            }`}
          >
            {t.label}
            {tab === t.id && (
              <span className="absolute inset-x-0 -bottom-px h-0.5 bg-slate-900" />
            )}
          </button>
        ))}
        <button
          onClick={() => void fetchState()}
          className="text-xs text-slate-400 hover:text-slate-700 px-2 py-2"
          title="Rafraîchir"
          disabled={loading}
        >
          {loading ? "…" : "↻"}
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-3">
        {!state ? (
          <div className="text-xs text-slate-400 text-center py-8">
            Chargement…
          </div>
        ) : tab === "ordonnances" ? (
          <OrdonnancesView
            ordonnances={state.ordonnances}
            highlightIds={highlightIds.ordo}
          />
        ) : tab === "stock" ? (
          <StockView machines={state.machines} />
        ) : (
          <AuditView audit={state.audit} highlightIds={highlightIds.audit} />
        )}
      </div>
    </div>
  );
}

// ----------------- Ordonnances -----------------

const STATUS_STYLES: Record<string, string> = {
  draft: "bg-slate-100 text-slate-700 border-slate-200",
  pending_signature: "bg-amber-100 text-amber-800 border-amber-200",
  signed: "bg-emerald-100 text-emerald-800 border-emerald-200",
  rejected: "bg-red-100 text-red-800 border-red-200",
};

const STATUS_LABEL: Record<string, string> = {
  draft: "Brouillon",
  pending_signature: "En attente",
  signed: "Signée",
  rejected: "Rejetée",
};

function OrdonnancesView({
  ordonnances,
  highlightIds,
}: {
  ordonnances: Ordonnance[];
  highlightIds: Set<string>;
}) {
  const [perfadomOpen, setPerfadomOpen] = useState<string | null>(null);
  const openOrd = perfadomOpen
    ? ordonnances.find((o) => o.id === perfadomOpen)
    : null;
  const openMeta = openOrd ? parsePerfadomMetadata(openOrd.metadataJson) : null;

  if (ordonnances.length === 0) {
    return (
      <div className="text-xs text-slate-400 text-center py-8">
        Aucune ordonnance
      </div>
    );
  }
  return (
    <>
      <div className="space-y-2.5">
        {ordonnances.map((o) => (
          <OrdonnanceCard
            key={o.id}
            ord={o}
            highlight={highlightIds.has(o.id)}
            onOpenPerfadom={() => setPerfadomOpen(o.id)}
          />
        ))}
      </div>
      {openOrd && openMeta && (
        <PerfadomModal
          open={true}
          onClose={() => setPerfadomOpen(null)}
          ordonnance={openOrd}
          metadata={openMeta}
        />
      )}
    </>
  );
}

function fmtDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function calcAge(iso: string): number {
  const d = new Date(iso);
  const diff = Date.now() - d.getTime();
  return Math.floor(diff / (1000 * 60 * 60 * 24 * 365.25));
}

function OrdonnanceCard({
  ord,
  highlight,
  onOpenPerfadom,
}: {
  ord: Ordonnance;
  highlight: boolean;
  onOpenPerfadom: () => void;
}) {
  const [open, setOpen] = useState(highlight);
  const isPerfadom = ord.type === "perfadom";
  return (
    <div
      className={`border rounded-md transition ${
        highlight
          ? "border-emerald-400 bg-emerald-50/40 shadow-sm"
          : isPerfadom
          ? "border-indigo-200 bg-indigo-50/30"
          : "border-slate-200 bg-white"
      }`}
    >
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full text-left px-3 py-2 flex items-start gap-2 hover:bg-slate-50/50"
      >
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-mono text-[10px] text-slate-400">
              {ord.id.slice(-8)}
            </span>
            {isPerfadom && (
              <span className="px-1.5 py-0.5 rounded text-[10px] border border-indigo-300 bg-indigo-100 text-indigo-800 font-semibold tracking-wide">
                PERFADOM
              </span>
            )}
            <span
              className={`px-1.5 py-0.5 rounded text-[10px] border ${
                STATUS_STYLES[ord.status] ?? "bg-slate-100"
              }`}
            >
              {STATUS_LABEL[ord.status] ?? ord.status}
            </span>
            {highlight && (
              <span className="text-[10px] text-emerald-700 font-medium">
                ⊕ NOUVEAU
              </span>
            )}
          </div>
          <div className="text-sm font-medium text-slate-800 mt-0.5">
            {ord.patient.civilite} {ord.patient.prenom} {ord.patient.nom}
            <span className="text-slate-400 font-normal ml-1.5 text-xs">
              · {calcAge(ord.patient.dateNaissance)} ans
            </span>
          </div>
          {ord.motif && (
            <div className="text-xs text-slate-600 mt-0.5 truncate">
              {ord.motif}
            </div>
          )}
        </div>
        <span className="text-slate-400 text-xs">{open ? "▾" : "▸"}</span>
      </button>

      {open && (
        <div className="border-t border-slate-100 px-3 py-2.5 text-xs space-y-2">
          <div className="text-slate-500 grid grid-cols-2 gap-1">
            <div>
              <span className="text-slate-400">Créée</span>{" "}
              {fmtDate(ord.createdAt)}
            </div>
            {ord.signedAt && (
              <div>
                <span className="text-slate-400">Signée</span>{" "}
                {fmtDate(ord.signedAt)}
              </div>
            )}
            <div>
              <span className="text-slate-400">Demandeur</span>{" "}
              {ord.demandeur.civilite} {ord.demandeur.nom}{" "}
              <span className="text-slate-400">({ord.demandeur.role})</span>
            </div>
            <div>
              <span className="text-slate-400">Signataire</span>{" "}
              {ord.signer
                ? `${ord.signer.civilite} ${ord.signer.nom}`
                : "—"}
            </div>
          </div>

          {ord.items.length > 0 && !isPerfadom && (
            <div>
              <div className="text-[10px] text-slate-400 uppercase tracking-wide mb-1">
                {ord.items.length} item{ord.items.length > 1 ? "s" : ""}
              </div>
              <ul className="space-y-1">
                {ord.items.map((it) => (
                  <li
                    key={it.id}
                    className="bg-slate-50 rounded px-2 py-1.5 border border-slate-100"
                  >
                    {it.type === "machine" && it.machine ? (
                      <div>
                        <span className="text-[10px] text-blue-700 font-medium uppercase">
                          {it.machine.type}
                        </span>{" "}
                        <span className="font-medium">{it.machine.modele}</span>
                        {it.machine.taille && (
                          <span className="text-slate-500"> · {it.machine.taille}</span>
                        )}
                        <div className="text-slate-500 mt-0.5">
                          qté {it.quantite}
                          {it.dureeJours && ` · ${it.dureeJours} j`}
                        </div>
                      </div>
                    ) : it.medication ? (
                      <div>
                        <span className="text-[10px] text-purple-700 font-medium uppercase">
                          MÉDICAMENT
                        </span>{" "}
                        <span className="font-medium">
                          {it.medication.nomCommercial}
                        </span>
                        {it.medication.dosageDefault && (
                          <span className="text-slate-500">
                            {" "}
                            · {it.medication.dosageDefault}
                          </span>
                        )}
                        <div className="text-slate-500 mt-0.5">
                          qté {it.quantite}
                          {it.dureeJours && ` · ${it.dureeJours} j`}
                          {it.posologie && (
                            <span className="italic"> · {it.posologie}</span>
                          )}
                        </div>
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {ord.notes && (
            <div className="text-slate-600">
              <span className="text-[10px] text-slate-400 uppercase tracking-wide">
                Notes
              </span>
              <div>{ord.notes}</div>
            </div>
          )}

          {isPerfadom && (
            <PerfadomMiniSummary ord={ord} onOpen={onOpenPerfadom} />
          )}
        </div>
      )}
    </div>
  );
}

function PerfadomMiniSummary({
  ord,
  onOpen,
}: {
  ord: Ordonnance;
  onOpen: () => void;
}) {
  const meta = parsePerfadomMetadata(ord.metadataJson);
  if (!meta) return null;
  return (
    <div className="border-t border-indigo-200 pt-2 mt-1 space-y-1.5">
      <div className="text-[10px] text-indigo-700 uppercase tracking-wide font-medium">
        {meta.produits.length} produit{meta.produits.length > 1 ? "s" : ""} à perfuser
      </div>
      <ul className="space-y-1">
        {meta.produits.map((p, i) => (
          <li
            key={i}
            className="bg-indigo-50/60 border border-indigo-100 rounded px-2 py-1 text-[11px]"
          >
            <div className="font-medium text-slate-800 truncate">
              {p.denomination}
            </div>
            <div className="text-slate-500 text-[10px]">
              {p.frequenceParJour}/j × {p.dureeCureJours}j ({p.nbPerfusionsTotal} perfs)
              {p.renouvellements ? ` · renouv. ${p.renouvellements}×` : ""}
            </div>
          </li>
        ))}
      </ul>
      {ord.items.length > 0 && (
        <div className="border-t border-indigo-100 pt-1.5">
          <div className="text-[10px] text-slate-500 uppercase tracking-wide font-medium mb-1">
            Matériel à dispenser
            {ord.status !== "signed" ? " (à la signature)" : ""}
          </div>
          <ul className="space-y-0.5">
            {ord.items
              .filter((it) => it.type === "machine" && it.machine)
              .map((it) => (
                <li key={it.id} className="text-[11px] text-slate-700 flex justify-between gap-2">
                  <span className="truncate">{it.machine?.modele}</span>
                  <span className="font-mono tabular-nums text-slate-500">×{it.quantite}</span>
                </li>
              ))}
          </ul>
        </div>
      )}
      <button
        onClick={onOpen}
        className="w-full text-[11px] py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded font-medium transition"
      >
        📄 Voir le formulaire S3327
      </button>
    </div>
  );
}

// ----------------- Stock -----------------

const TYPE_LABEL: Record<string, string> = {
  CPAP: "CPAP / apnée",
  oxygene: "Oxygénothérapie",
  perfusion: "Perfusion",
  dialyse: "Dialyse",
  nutrition_enterale: "Nutrition entérale",
};

function StockView({ machines }: { machines: Machine[] }) {
  const grouped: Record<string, Machine[]> = {};
  for (const m of machines) {
    grouped[m.type] = grouped[m.type] ?? [];
    grouped[m.type].push(m);
  }
  return (
    <div className="space-y-3">
      {Object.entries(grouped).map(([type, list]) => (
        <div key={type}>
          <div className="text-[10px] text-slate-400 uppercase tracking-wide mb-1.5 font-medium">
            {TYPE_LABEL[type] ?? type}
          </div>
          <div className="space-y-1">
            {list.map((m) => (
              <div
                key={m.id}
                className="flex items-center gap-2 px-2 py-1.5 rounded border border-slate-100 bg-white"
              >
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-medium text-slate-800 truncate">
                    {m.modele}
                  </div>
                  <div className="text-[10px] text-slate-500 truncate">
                    {m.marque ?? "—"}
                    {m.taille && ` · ${m.taille}`}
                  </div>
                </div>
                <StockBadge stock={m.stock} />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function StockBadge({ stock }: { stock: number }) {
  const cls =
    stock === 0
      ? "bg-red-100 text-red-700 border-red-200"
      : stock < 5
      ? "bg-amber-100 text-amber-700 border-amber-200"
      : "bg-emerald-100 text-emerald-700 border-emerald-200";
  return (
    <span
      className={`text-xs font-mono font-medium tabular-nums px-2 py-0.5 rounded border ${cls} min-w-[2.5rem] text-center`}
    >
      {stock}
    </span>
  );
}

// ----------------- Audit -----------------

const STATUS_ICON: Record<string, string> = {
  success: "✓",
  error: "⚠",
  denied: "🚫",
};

const STATUS_COLOR: Record<string, string> = {
  success: "text-emerald-700",
  error: "text-amber-700",
  denied: "text-red-700",
};

function AuditView({
  audit,
  highlightIds,
}: {
  audit: AuditEntry[];
  highlightIds: Set<string>;
}) {
  if (audit.length === 0) {
    return (
      <div className="text-xs text-slate-400 text-center py-8">
        Journal vide
      </div>
    );
  }
  return (
    <div className="space-y-1">
      {audit.map((e) => {
        const hl = highlightIds.has(e.id);
        return (
          <div
            key={e.id}
            className={`px-2 py-1.5 rounded text-xs flex items-start gap-2 border transition ${
              hl
                ? "border-emerald-300 bg-emerald-50/40"
                : "border-transparent hover:bg-slate-50"
            }`}
          >
            <span className={`mt-0.5 ${STATUS_COLOR[e.status] ?? ""}`}>
              {STATUS_ICON[e.status] ?? "·"}
            </span>
            <span className="text-slate-400 tabular-nums text-[10px] mt-1">
              {new Date(e.timestamp).toLocaleTimeString("fr-FR", {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
              })}
            </span>
            <div className="flex-1 min-w-0">
              <div>
                <span className="font-mono font-medium text-slate-800">
                  {e.tool}
                </span>
                {e.user && (
                  <span className="text-slate-500">
                    {" "}
                    · {e.user.civilite} {e.user.nom}
                  </span>
                )}
                {e.role && (
                  <span className="text-slate-400"> ({e.role})</span>
                )}
              </div>
              {e.errorMsg && (
                <div className="text-red-700 text-[11px] mt-0.5">
                  {e.errorMsg}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
