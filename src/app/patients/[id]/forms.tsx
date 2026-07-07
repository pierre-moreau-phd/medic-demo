"use client";

import { useRef, useTransition, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  addCommentaire,
  addConstante,
  addSuiviRdv,
  markSuiviDone,
} from "../actions";
import { useCurrentUser } from "@/components/current-user";

export type SoignantOption = { id: string; label: string };

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
      {label}
      {children}
    </label>
  );
}

function SoignantSelect({
  name,
  soignants,
}: {
  name: string;
  soignants: SoignantOption[];
}) {
  // Pré-sélectionne l'utilisateur connecté (menu compte de la nav) quand il
  // fait partie des soignants proposés.
  const { currentUser } = useCurrentUser();
  const preferred =
    soignants.find((s) => s.id === currentUser?.id)?.id ??
    soignants[0]?.id ??
    "";
  return (
    <select
      key={preferred}
      name={name}
      className="h-9 w-full rounded-md border border-slate-200 bg-white px-2 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/50"
      defaultValue={preferred}
    >
      {soignants.map((s) => (
        <option key={s.id} value={s.id}>
          {s.label}
        </option>
      ))}
    </select>
  );
}

function useResettingAction(action: (fd: FormData) => Promise<void>) {
  const ref = useRef<HTMLFormElement>(null);
  const [pending, startTransition] = useTransition();
  const formAction = (fd: FormData) =>
    startTransition(async () => {
      await action(fd);
      ref.current?.reset();
    });
  return { ref, pending, formAction };
}

export function ConstanteForm({
  patientId,
  soignants,
}: {
  patientId: string;
  soignants: SoignantOption[];
}) {
  const { ref, pending, formAction } = useResettingAction(addConstante);
  return (
    <form
      ref={ref}
      action={formAction}
      className="rounded-lg border border-slate-200 bg-white p-4"
    >
      <input type="hidden" name="patientId" value={patientId} />
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        Nouvelle mesure
      </p>
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Field label="Poids (kg)">
          <Input name="poidsKg" inputMode="decimal" placeholder="70,5" />
        </Field>
        <Field label="Taille (cm)">
          <Input name="tailleCm" inputMode="decimal" placeholder="172" />
        </Field>
        <Field label="Température (°C)">
          <Input name="temperatureC" inputMode="decimal" placeholder="36,8" />
        </Field>
        <Field label="Tension (mmHg)">
          <div className="flex items-center gap-1">
            <Input
              name="tensionSystolique"
              inputMode="numeric"
              placeholder="130"
              aria-label="Tension systolique"
            />
            <span className="text-slate-400">/</span>
            <Input
              name="tensionDiastolique"
              inputMode="numeric"
              placeholder="80"
              aria-label="Tension diastolique"
            />
          </div>
        </Field>
        <Field label="Fréq. cardiaque (bpm)">
          <Input name="frequenceCardiaque" inputMode="numeric" placeholder="72" />
        </Field>
        <Field label="SpO₂ (%)">
          <Input name="spo2" inputMode="numeric" placeholder="97" />
        </Field>
        <div className="col-span-2">
          <Field label="Mesurée par">
            <SoignantSelect name="mesureParId" soignants={soignants} />
          </Field>
        </div>
        <div className="col-span-2 sm:col-span-4">
          <Field label="Note (optionnelle)">
            <Input
              name="note"
              placeholder="Contexte de la mesure, observation…"
            />
          </Field>
        </div>
      </div>
      <div className="mt-3 flex justify-end">
        <Button size="sm" type="submit" disabled={pending}>
          {pending ? "Enregistrement…" : "Enregistrer la mesure"}
        </Button>
      </div>
    </form>
  );
}

export function CommentaireForm({
  patientId,
  soignants,
}: {
  patientId: string;
  soignants: SoignantOption[];
}) {
  const { ref, pending, formAction } = useResettingAction(addCommentaire);
  return (
    <form
      ref={ref}
      action={formAction}
      className="rounded-lg border border-slate-200 bg-white p-4"
    >
      <input type="hidden" name="patientId" value={patientId} />
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        Ajouter un commentaire
      </p>
      <div className="mt-3 grid gap-3">
        <textarea
          name="texte"
          required
          rows={3}
          placeholder="Observation, transmission, consigne…"
          className="w-full rounded-md border border-slate-200 bg-white p-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/50"
        />
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="w-full sm:w-64">
            <Field label="Auteur">
              <SoignantSelect name="auteurId" soignants={soignants} />
            </Field>
          </div>
          <Button size="sm" type="submit" disabled={pending}>
            {pending ? "Publication…" : "Publier"}
          </Button>
        </div>
      </div>
    </form>
  );
}

export function SuiviRdvForm({
  patientId,
  soignants,
}: {
  patientId: string;
  soignants: SoignantOption[];
}) {
  const { ref, pending, formAction } = useResettingAction(addSuiviRdv);
  return (
    <form
      ref={ref}
      action={formAction}
      className="rounded-lg border border-slate-200 bg-white p-4"
    >
      <input type="hidden" name="patientId" value={patientId} />
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        Planifier un suivi
      </p>
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_170px_minmax(0,240px)_auto] sm:items-end">
        <Field label="Motif">
          <Input
            name="motif"
            required
            placeholder="Contrôle du matériel, renouvellement…"
          />
        </Field>
        <Field label="Échéance">
          <Input name="dueAt" type="date" required />
        </Field>
        <Field label="Assigné à">
          <SoignantSelect name="assigneId" soignants={soignants} />
        </Field>
        <Button size="sm" type="submit" disabled={pending}>
          {pending ? "Ajout…" : "Planifier"}
        </Button>
      </div>
    </form>
  );
}

export function SuiviDoneButton({
  id,
  patientId,
}: {
  id: string;
  patientId: string;
}) {
  const [pending, startTransition] = useTransition();
  return (
    <form
      action={(fd) => startTransition(async () => markSuiviDone(fd))}
      className="shrink-0"
    >
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="patientId" value={patientId} />
      <Button size="sm" variant="outline" type="submit" disabled={pending}>
        {pending ? "…" : "Fait"}
      </Button>
    </form>
  );
}
