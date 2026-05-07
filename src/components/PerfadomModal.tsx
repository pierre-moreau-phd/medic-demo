"use client";

import { useEffect } from "react";
import { PerfadomFormView } from "./PerfadomFormView";
import type { PerfadomMetadata } from "@/lib/perfadom";

type Props = {
  open: boolean;
  onClose: () => void;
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
};

export function PerfadomModal({ open, onClose, ordonnance, metadata }: Props) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-start justify-center overflow-y-auto py-8 print:bg-white print:p-0"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-lg shadow-xl max-w-4xl w-full mx-4 print:shadow-none print:max-w-none print:mx-0"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5 print:hidden">
          <div>
            <div className="text-sm font-medium">
              Formulaire PERFADOM (S3327)
            </div>
            <div className="text-xs text-slate-500 font-mono">
              {ordonnance.id.slice(-12)}
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => window.print()}
              className="text-xs px-3 py-1.5 bg-slate-900 text-white rounded-md hover:bg-slate-700"
            >
              🖨️ Imprimer / PDF
            </button>
            <button
              onClick={onClose}
              className="text-xs px-3 py-1.5 border border-slate-300 rounded-md hover:bg-slate-50"
            >
              Fermer
            </button>
          </div>
        </div>
        <div className="p-5 perfadom-print">
          <PerfadomFormView ordonnance={ordonnance} metadata={metadata} />
        </div>
      </div>
    </div>
  );
}
