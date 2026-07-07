"use client";

import { useCallback, useEffect, useState } from "react";
import { Activity, FileText, Loader2, Package, RotateCw } from "lucide-react";
import { parsePerfadomMetadata } from "@/lib/perfadom";
import { parseOahMetadata } from "@/lib/oah";
import { parseAlerts, type SafetyAlert } from "@/lib/medical-rules";
import {
  ORDONNANCE_STATUS_LABEL,
  ORDONNANCE_STATUS_STYLES,
} from "@/lib/patient-ui";
import { cn } from "@/lib/utils";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs";
import { PerfadomModal } from "./PerfadomModal";
import { OahModal } from "./OahModal";
import { OrdonnanceClassiqueModal } from "./OrdonnanceClassiqueModal";
import type { PrescripteurInfo } from "./OrdonnanceClassiqueView";

type Patient = {
  id?: string;
  civilite: string;
  nom: string;
  prenom: string;
  dateNaissance: string;
};
type Etablissement = {
  raisonSociale: string;
  adresse: string | null;
  ville: string | null;
  codePostal: string | null;
  finess: string | null;
};
type UserRef = {
  id?: string;
  civilite: string;
  nom: string;
  prenom: string;
  role?: string;
  specialite?: string | null;
  rppsFictif?: string | null;
  telephone?: string | null;
  etablissement?: Etablissement | null;
};

// Nom cliquable → fiche médecin (les IDE/admins n'ont pas de fiche dédiée).
function MedecinLink({ user }: { user: UserRef }) {
  const name = `${user.civilite} ${user.nom}`;
  if (user.id && user.role === "medecin") {
    return (
      <a
        href={`/medecins/${user.id}`}
        onClick={(e) => e.stopPropagation()}
        className="hover:text-brand-800 hover:underline underline-offset-2"
        title="Ouvrir la fiche médecin"
      >
        {name}
      </a>
    );
  }
  return <>{name}</>;
}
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
    formeGalenique: string | null;
  } | null;
};
type Ordonnance = {
  id: string;
  status: "draft" | "pending_signature" | "signed" | "rejected" | string;
  type: "standard" | "perfadom" | string;
  metadataJson: string | null;
  warningsJson: string | null;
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
  const [previousState, setPreviousState] = useState<{
    ordoIds: Set<string>;
    ordoStatuses: Map<string, string>;
    auditIds: Set<string>;
    stocks: Map<string, number>;
  }>({
    ordoIds: new Set(),
    ordoStatuses: new Map(),
    auditIds: new Set(),
    stocks: new Map(),
  });
  const [highlights, setHighlights] = useState<{
    newOrdo: Set<string>;
    statusChangedOrdo: Set<string>;
    newAudit: Set<string>;
    changedStock: Set<string>;
  }>({
    newOrdo: new Set(),
    statusChangedOrdo: new Set(),
    newAudit: new Set(),
    changedStock: new Set(),
  });

  const fetchState = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch("/api/state");
      const data: State = await r.json();
      setState((prev) => {
        if (prev) {
          const newOrdo = new Set(
            data.ordonnances
              .filter((o) => !previousState.ordoIds.has(o.id))
              .map((o) => o.id),
          );
          const statusChanged = new Set(
            data.ordonnances
              .filter((o) => {
                const prevStatus = previousState.ordoStatuses.get(o.id);
                return prevStatus !== undefined && prevStatus !== o.status;
              })
              .map((o) => o.id),
          );
          const newAudit = new Set(
            data.audit
              .filter((a) => !previousState.auditIds.has(a.id))
              .map((a) => a.id),
          );
          const changedStock = new Set(
            data.machines
              .filter((m) => {
                const prevStock = previousState.stocks.get(m.id);
                return prevStock !== undefined && prevStock !== m.stock;
              })
              .map((m) => m.id),
          );
          setHighlights({
            newOrdo,
            statusChangedOrdo: statusChanged,
            newAudit,
            changedStock,
          });
          setTimeout(() => {
            setHighlights({
              newOrdo: new Set(),
              statusChangedOrdo: new Set(),
              newAudit: new Set(),
              changedStock: new Set(),
            });
          }, 3000);
        }
        return data;
      });
      setPreviousState({
        ordoIds: new Set(data.ordonnances.map((o) => o.id)),
        ordoStatuses: new Map(data.ordonnances.map((o) => [o.id, o.status])),
        auditIds: new Set(data.audit.map((a) => a.id)),
        stocks: new Map(data.machines.map((m) => [m.id, m.stock])),
      });
    } finally {
      setLoading(false);
    }
  }, [previousState]);

  useEffect(() => {
    void fetchState();
    // intentional: only on refreshKey change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshKey]);

  return (
    <Tabs
      value={tab}
      onValueChange={(v) => setTab(v as TabId)}
      className="bg-white rounded-lg border border-slate-200 flex flex-col h-full min-h-0"
    >
      <div className="flex items-center border-b border-slate-200">
        <TabsList className="flex-1 border-0">
          <TabsTrigger value="ordonnances" className="gap-1.5">
            <FileText className="h-3.5 w-3.5" />
            Ordonnances
          </TabsTrigger>
          <TabsTrigger value="stock" className="gap-1.5">
            <Package className="h-3.5 w-3.5" />
            Stock
          </TabsTrigger>
          <TabsTrigger value="audit" className="gap-1.5">
            <Activity className="h-3.5 w-3.5" />
            Audit
          </TabsTrigger>
        </TabsList>
        <Button
          onClick={() => void fetchState()}
          variant="ghost"
          size="icon-sm"
          className="mx-1 text-slate-400 hover:text-slate-700"
          title="Rafraîchir"
          disabled={loading}
        >
          {loading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <RotateCw className="h-3.5 w-3.5" />
          )}
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto p-3">
        {!state ? (
          <div className="text-xs text-slate-400 text-center py-8">
            Chargement…
          </div>
        ) : (
          <>
            <TabsContent value="ordonnances" className="mt-0">
              <OrdonnancesView
                ordonnances={state.ordonnances}
                highlightIds={highlights.newOrdo}
                statusChangedIds={highlights.statusChangedOrdo}
              />
            </TabsContent>
            <TabsContent value="stock" className="mt-0">
              <StockView
                machines={state.machines}
                changedIds={highlights.changedStock}
              />
            </TabsContent>
            <TabsContent value="audit" className="mt-0">
              <AuditView
                audit={state.audit}
                highlightIds={highlights.newAudit}
              />
            </TabsContent>
          </>
        )}
      </div>
    </Tabs>
  );
}

// ----------------- Ordonnances -----------------

const STATUS_STYLES = ORDONNANCE_STATUS_STYLES;
const STATUS_LABEL = ORDONNANCE_STATUS_LABEL;

function OrdonnancesView({
  ordonnances,
  highlightIds,
  statusChangedIds = new Set<string>(),
}: {
  ordonnances: Ordonnance[];
  highlightIds: Set<string>;
  statusChangedIds?: Set<string>;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  const openOrd = openId ? ordonnances.find((o) => o.id === openId) : null;
  const perfadomMeta =
    openOrd?.type === "perfadom" ? parsePerfadomMetadata(openOrd.metadataJson) : null;
  const oahMeta =
    openOrd?.type === "oah" ? parseOahMetadata(openOrd.metadataJson) : null;
  const standardOrd =
    openOrd && openOrd.type !== "perfadom" && openOrd.type !== "oah"
      ? openOrd
      : null;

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
            statusChanged={statusChangedIds.has(o.id)}
            onOpenForm={() => setOpenId(o.id)}
          />
        ))}
      </div>
      {openOrd && perfadomMeta && (
        <PerfadomModal
          open={true}
          onClose={() => setOpenId(null)}
          ordonnance={openOrd}
          metadata={perfadomMeta}
          commentaire={openOrd.motif ?? openOrd.notes}
        />
      )}
      {openOrd && oahMeta && (
        <OahModal
          open={true}
          onClose={() => setOpenId(null)}
          ordonnance={openOrd}
          metadata={oahMeta}
        />
      )}
      {standardOrd && (
        <OrdonnanceClassiqueModal
          open={true}
          onClose={() => setOpenId(null)}
          ordonnance={{
            id: standardOrd.id,
            status: standardOrd.status,
            createdAt: standardOrd.createdAt,
            signedAt: standardOrd.signedAt,
            motif: standardOrd.motif,
            notes: standardOrd.notes,
            patient: standardOrd.patient,
            signer: standardOrd.signer
              ? {
                  civilite: standardOrd.signer.civilite,
                  nom: standardOrd.signer.nom,
                  prenom: standardOrd.signer.prenom,
                }
              : null,
          }}
          prescripteur={resolvePrescripteur(standardOrd)}
          items={standardOrd.items.map((it) => ({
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
        />
      )}
    </>
  );
}

// Prescripteur d'une ordonnance = médecin signataire, sinon demandeur médecin.
function resolvePrescripteur(o: Ordonnance): PrescripteurInfo {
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
  statusChanged,
  onOpenForm,
}: {
  ord: Ordonnance;
  highlight: boolean;
  statusChanged: boolean;
  onOpenForm: () => void;
}) {
  const [open, setOpen] = useState(highlight || statusChanged);
  const isPerfadom = ord.type === "perfadom";
  const isOah = ord.type === "oah";
  const isTypedForm = isPerfadom || isOah;
  return (
    <div
      className={`border rounded-md transition ${statusChanged ? "status-flash" : ""} ${
        highlight
          ? "border-emerald-400 bg-emerald-50/40 shadow-sm"
          : isPerfadom
            ? "border-indigo-200 bg-indigo-50/30"
            : isOah
              ? "border-cyan-200 bg-cyan-50/30"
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
            {isOah && (
              <span className="px-1.5 py-0.5 rounded text-[10px] border border-cyan-300 bg-cyan-100 text-cyan-800 font-semibold tracking-wide">
                OAH O₂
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
            {statusChanged && !highlight && (
              <span className="text-[10px] text-emerald-700 font-medium">
                ↻ MAJ
              </span>
            )}
            <SafetyBadge warningsJson={ord.warningsJson} />
          </div>
          <div className="text-sm font-medium text-slate-800 mt-0.5">
            {ord.patient.id ? (
              <a
                href={`/patients/${ord.patient.id}`}
                onClick={(e) => e.stopPropagation()}
                className="hover:text-brand-800 hover:underline underline-offset-2"
                title="Ouvrir la fiche patient"
              >
                {ord.patient.civilite} {ord.patient.prenom} {ord.patient.nom}
              </a>
            ) : (
              <>
                {ord.patient.civilite} {ord.patient.prenom} {ord.patient.nom}
              </>
            )}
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
              <MedecinLink user={ord.demandeur} />{" "}
              <span className="text-slate-400">({ord.demandeur.role})</span>
            </div>
            <div>
              <span className="text-slate-400">Signataire</span>{" "}
              {ord.signer ? <MedecinLink user={ord.signer} /> : "—"}
            </div>
          </div>

          {ord.items.length > 0 && !isTypedForm && (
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

          <SafetyAlertsBanner warningsJson={ord.warningsJson} />

          {isPerfadom && (
            <PerfadomMiniSummary ord={ord} onOpen={onOpenForm} />
          )}
          {isOah && <OahMiniSummary ord={ord} onOpen={onOpenForm} />}
          {!isTypedForm && (
            <button
              onClick={onOpenForm}
              className="w-full rounded bg-slate-700 py-1.5 text-[11px] font-medium text-white transition hover:bg-slate-800"
            >
              📄 Voir l'ordonnance
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function OahMiniSummary({
  ord,
  onOpen,
}: {
  ord: Ordonnance;
  onOpen: () => void;
}) {
  const meta = parseOahMetadata(ord.metadataJson);
  if (!meta) return null;
  return (
    <div className="border-t border-cyan-200 pt-2 mt-1 space-y-1.5">
      <div className="text-[10px] text-cyan-700 uppercase tracking-wide font-medium">
        Oxygénothérapie {meta.type}
      </div>
      <div className="bg-cyan-50/60 border border-cyan-100 rounded px-2 py-1 text-[11px]">
        <div className="font-medium text-slate-800">
          {meta.source === "concentrateur_fixe" && "Concentrateur fixe"}
          {meta.source === "concentrateur_portable" && "Concentrateur portable"}
          {meta.source === "o2_liquide" && "Oxygène liquide"}
          {meta.source === "o2_gazeux" && "Oxygène gazeux"}
        </div>
        <div className="text-slate-500 text-[10px]">
          {meta.debit.repos !== undefined && `${meta.debit.repos} L/min repos`}
          {meta.debit.repos !== undefined && meta.debit.effort !== undefined && " · "}
          {meta.debit.effort !== undefined && `${meta.debit.effort} L/min effort`}
          {" · "}
          {meta.dureeParJourHeures} h/24h
          {" · "}
          {meta.dureeMois} mois
        </div>
      </div>
      {ord.items.length > 0 && (
        <div className="border-t border-cyan-100 pt-1.5">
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
        className="w-full text-[11px] py-1.5 bg-cyan-600 hover:bg-cyan-700 text-white rounded font-medium transition"
      >
        📄 Voir le formulaire S3326
      </button>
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

// ----------------- Safety alerts -----------------

const SEVERITY_STYLES: Record<string, { bg: string; text: string; icon: string }> = {
  critical: { bg: "bg-red-50 border-red-300", text: "text-red-800", icon: "🚨" },
  warning: { bg: "bg-amber-50 border-amber-300", text: "text-amber-900", icon: "⚠️" },
  info: { bg: "bg-blue-50 border-blue-200", text: "text-blue-800", icon: "ℹ️" },
};

function SafetyBadge({ warningsJson }: { warningsJson: string | null }) {
  const alerts = parseAlerts(warningsJson);
  if (alerts.length === 0) return null;
  const hasCritical = alerts.some((a) => a.severity === "critical");
  const hasWarning = alerts.some((a) => a.severity === "warning");
  const cls = hasCritical
    ? "bg-red-100 text-red-800 border-red-300"
    : hasWarning
      ? "bg-amber-100 text-amber-800 border-amber-300"
      : "bg-blue-100 text-blue-800 border-blue-200";
  const icon = hasCritical ? "🚨" : hasWarning ? "⚠️" : "ℹ️";
  return (
    <span
      className={`px-1.5 py-0.5 rounded text-[10px] border font-medium ${cls}`}
      title={`${alerts.length} alerte${alerts.length > 1 ? "s" : ""}`}
    >
      {icon} {alerts.length}
    </span>
  );
}

function SafetyAlertsBanner({ warningsJson }: { warningsJson: string | null }) {
  const alerts = parseAlerts(warningsJson);
  if (alerts.length === 0) return null;
  return (
    <div className="space-y-1.5">
      <div className="text-[10px] text-slate-400 uppercase tracking-wide font-medium">
        Alertes de sécurité ({alerts.length})
      </div>
      <ul className="space-y-1">
        {alerts.map((a: SafetyAlert, i) => {
          const style = SEVERITY_STYLES[a.severity] ?? SEVERITY_STYLES.info;
          return (
            <li
              key={i}
              className={`border rounded p-1.5 text-[11px] ${style.bg} ${style.text}`}
            >
              <div className="font-medium flex items-baseline gap-1">
                <span>{style.icon}</span>
                <span className="uppercase text-[9px] tracking-wide opacity-80">
                  {a.severity}
                </span>
                <span>·</span>
                <span>{a.rule}</span>
              </div>
              <div className="mt-0.5 leading-snug">{a.message}</div>
            </li>
          );
        })}
      </ul>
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

function StockView({
  machines,
  changedIds = new Set<string>(),
}: {
  machines: Machine[];
  changedIds?: Set<string>;
}) {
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
                <StockBadge stock={m.stock} flashing={changedIds.has(m.id)} />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function StockBadge({
  stock,
  flashing = false,
}: {
  stock: number;
  flashing?: boolean;
}) {
  const cls =
    stock === 0
      ? "bg-red-100 text-red-700 border-red-200"
      : stock < 5
      ? "bg-amber-100 text-amber-700 border-amber-200"
      : "bg-emerald-100 text-emerald-700 border-emerald-200";
  return (
    <span
      className={`text-xs font-mono font-medium tabular-nums px-2 py-0.5 rounded border ${cls} min-w-[2.5rem] text-center ${
        flashing ? "stock-flash" : ""
      }`}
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
