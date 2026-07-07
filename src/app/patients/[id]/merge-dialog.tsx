"use client";

import { useState, useTransition } from "react";
import { GitMerge } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { mergePatientsAction } from "../actions";

export type MergeCandidate = { id: string; label: string; homonyme: boolean };

export function MergeDialog({
  patientId,
  patientLabel,
  candidates,
}: {
  patientId: string;
  patientLabel: string;
  candidates: MergeCandidate[];
}) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const homonymes = candidates.filter((c) => c.homonyme);
  const autres = candidates.filter((c) => !c.homonyme);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline">
          <GitMerge className="mr-1.5 h-3.5 w-3.5" />
          Fusionner un doublon
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Fusionner un doublon</DialogTitle>
          <DialogDescription>
            Le dossier sélectionné sera <strong>archivé</strong> : ses
            ordonnances, constantes, commentaires et RDV de suivi seront
            réattribués à <strong>{patientLabel}</strong>, et ses coordonnées
            compléteront les champs vides de cette fiche.
          </DialogDescription>
        </DialogHeader>
        <form
          action={(fd) =>
            startTransition(async () => {
              await mergePatientsAction(fd);
              setOpen(false);
            })
          }
          className="space-y-3"
        >
          <input type="hidden" name="targetId" value={patientId} />
          <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
            Dossier en double à fusionner dans cette fiche
            <select
              name="sourceId"
              required
              defaultValue=""
              className="h-9 w-full rounded-md border border-slate-200 bg-white px-2 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/50"
            >
              <option value="" disabled>
                Choisir un dossier…
              </option>
              {homonymes.length > 0 && (
                <optgroup label="Homonymes (doublons probables)">
                  {homonymes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </optgroup>
              )}
              <optgroup label={homonymes.length > 0 ? "Autres patients" : "Patients"}>
                {autres.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </optgroup>
            </select>
          </label>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setOpen(false)}
            >
              Annuler
            </Button>
            <Button size="sm" type="submit" disabled={pending}>
              {pending ? "Fusion…" : "Fusionner"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
