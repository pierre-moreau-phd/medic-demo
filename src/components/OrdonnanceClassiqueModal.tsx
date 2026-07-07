"use client";

import { Printer } from "lucide-react";
import {
  OrdonnanceClassiqueView,
  type OrdonnanceClassiqueData,
  type OrdonnanceItemInfo,
  type PrescripteurInfo,
} from "./OrdonnanceClassiqueView";
import { OrdonnanceClassiquePdfDocument } from "./OrdonnancePdfDocument";
import { PdfDownloadButton } from "./PdfDownloadButton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";
import { Button } from "./ui/button";

type Props = {
  open: boolean;
  onClose: () => void;
  ordonnance: OrdonnanceClassiqueData;
  prescripteur: PrescripteurInfo;
  items: OrdonnanceItemInfo[];
};

export function OrdonnanceClassiqueModal({
  open,
  onClose,
  ordonnance,
  prescripteur,
  items,
}: Props) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent hideClose className="max-w-3xl">
        <DialogHeader>
          <div>
            <DialogTitle>Ordonnance</DialogTitle>
            <div className="mt-0.5 font-mono text-xs text-slate-500">
              {ordonnance.id.slice(-12)}
            </div>
          </div>
          <div className="flex gap-2">
            <PdfDownloadButton
              document={
                <OrdonnanceClassiquePdfDocument
                  ord={{ ...ordonnance, type: "standard" }}
                  prescripteur={prescripteur}
                  items={items}
                />
              }
              fileName={`Ordonnance-${ordonnance.patient.nom}-${ordonnance.id.slice(-6)}.pdf`}
              label="Télécharger PDF"
            />
            <Button onClick={() => window.print()} variant="outline" size="sm">
              <Printer className="h-4 w-4" />
              Imprimer
            </Button>
            <Button onClick={onClose} variant="outline" size="sm">
              Fermer
            </Button>
          </div>
        </DialogHeader>
        <div className="perfadom-print overflow-y-auto p-5">
          <OrdonnanceClassiqueView
            ordonnance={ordonnance}
            prescripteur={prescripteur}
            items={items}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
