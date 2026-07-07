"use client";

// Ouvre la vue d'une ordonnance depuis le dossier patient : formulaire
// réglementaire (PERFADOM S3327 / OAH S3326) ou ordonnance classique pour les
// prescriptions standard — même rendu que dans l'assistant.

import { useState } from "react";
import { FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PerfadomModal } from "@/components/PerfadomModal";
import { OahModal } from "@/components/OahModal";
import { OrdonnanceClassiqueModal } from "@/components/OrdonnanceClassiqueModal";
import type {
  OrdonnanceItemInfo,
  PrescripteurInfo,
} from "@/components/OrdonnanceClassiqueView";
import { parsePerfadomMetadata } from "@/lib/perfadom";
import { parseOahMetadata } from "@/lib/oah";

type OrdonnanceForModal = {
  id: string;
  status: string;
  createdAt: string;
  signedAt: string | null;
  motif?: string | null;
  notes?: string | null;
  patient: {
    civilite: string;
    nom: string;
    prenom: string;
    dateNaissance: string;
  };
  signer: { civilite: string; nom: string; prenom: string } | null;
};

export function OrdonnanceFormButton({
  type,
  metadataJson,
  ordonnance,
  commentaire,
  prescripteur,
  items,
}: {
  type: string;
  metadataJson: string | null;
  ordonnance: OrdonnanceForModal;
  commentaire?: string | null;
  prescripteur?: PrescripteurInfo;
  items?: OrdonnanceItemInfo[];
}) {
  const [open, setOpen] = useState(false);
  const perfadomMeta =
    type === "perfadom" ? parsePerfadomMetadata(metadataJson) : null;
  const oahMeta = type === "oah" ? parseOahMetadata(metadataJson) : null;
  const isTyped = Boolean(perfadomMeta || oahMeta);

  const label = perfadomMeta
    ? "Voir le formulaire S3327"
    : oahMeta
      ? "Voir le formulaire S3326"
      : "Voir l'ordonnance";

  return (
    <>
      <Button
        size="sm"
        variant="outline"
        className="h-7 px-2.5 text-xs"
        onClick={() => setOpen(true)}
      >
        <FileText
          className={isTyped ? "h-3.5 w-3.5 text-indigo-600" : "h-3.5 w-3.5 text-slate-500"}
        />
        {label}
      </Button>
      {open && perfadomMeta && (
        <PerfadomModal
          open
          onClose={() => setOpen(false)}
          ordonnance={ordonnance}
          metadata={perfadomMeta}
          commentaire={commentaire}
        />
      )}
      {open && oahMeta && (
        <OahModal
          open
          onClose={() => setOpen(false)}
          ordonnance={ordonnance}
          metadata={oahMeta}
        />
      )}
      {open && !isTyped && (
        <OrdonnanceClassiqueModal
          open
          onClose={() => setOpen(false)}
          ordonnance={ordonnance}
          prescripteur={prescripteur ?? null}
          items={items ?? []}
        />
      )}
    </>
  );
}
