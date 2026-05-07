"use client";

import { Printer } from "lucide-react";
import { OahFormView } from "./OahFormView";
import { OahPdfDocument } from "./OrdonnancePdfDocument";
import { PdfDownloadButton } from "./PdfDownloadButton";
import type { OahMetadata } from "@/lib/oah";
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
  metadata: OahMetadata;
};

export function OahModal({ open, onClose, ordonnance, metadata }: Props) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent hideClose className="max-w-4xl">
        <DialogHeader>
          <div>
            <DialogTitle>
              Formulaire Oxygénothérapie À Domicile (S3326)
            </DialogTitle>
            <div className="text-xs text-slate-500 font-mono mt-0.5">
              {ordonnance.id.slice(-12)}
            </div>
          </div>
          <div className="flex gap-2">
            <PdfDownloadButton
              document={
                <OahPdfDocument
                  ord={{ ...ordonnance, type: "oah" }}
                  metadata={metadata}
                />
              }
              fileName={`OAH-${ordonnance.patient.nom}-${ordonnance.id.slice(-6)}.pdf`}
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
        <div className="p-5 perfadom-print overflow-y-auto">
          <OahFormView ordonnance={ordonnance} metadata={metadata} />
        </div>
      </DialogContent>
    </Dialog>
  );
}
