"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { mergePatients } from "@/lib/merge-patients";

function numField(fd: FormData, name: string): number | null {
  const raw = String(fd.get(name) ?? "")
    .trim()
    .replace(",", ".");
  if (!raw) return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

function intField(fd: FormData, name: string): number | null {
  const n = numField(fd, name);
  return n == null ? null : Math.round(n);
}

function strField(fd: FormData, name: string): string | null {
  const raw = String(fd.get(name) ?? "").trim();
  return raw || null;
}

export async function addConstante(formData: FormData) {
  const patientId = String(formData.get("patientId") ?? "");
  if (!patientId) return;
  const data = {
    patientId,
    mesureParId: strField(formData, "mesureParId"),
    poidsKg: numField(formData, "poidsKg"),
    tailleCm: numField(formData, "tailleCm"),
    temperatureC: numField(formData, "temperatureC"),
    tensionSystolique: intField(formData, "tensionSystolique"),
    tensionDiastolique: intField(formData, "tensionDiastolique"),
    frequenceCardiaque: intField(formData, "frequenceCardiaque"),
    spo2: intField(formData, "spo2"),
    note: strField(formData, "note"),
  };
  const hasValue = [
    data.poidsKg,
    data.tailleCm,
    data.temperatureC,
    data.tensionSystolique,
    data.tensionDiastolique,
    data.frequenceCardiaque,
    data.spo2,
  ].some((v) => v != null);
  if (!hasValue) return;
  await prisma.constante.create({ data });
  revalidatePath(`/patients/${patientId}`);
}

export async function addCommentaire(formData: FormData) {
  const patientId = String(formData.get("patientId") ?? "");
  const texte = strField(formData, "texte");
  if (!patientId || !texte) return;
  await prisma.commentaire.create({
    data: { patientId, texte, auteurId: strField(formData, "auteurId") },
  });
  revalidatePath(`/patients/${patientId}`);
}

export async function addSuiviRdv(formData: FormData) {
  const patientId = String(formData.get("patientId") ?? "");
  const motif = strField(formData, "motif");
  const rawDue = strField(formData, "dueAt");
  if (!patientId || !motif || !rawDue) return;
  const dueAt = new Date(rawDue.length === 10 ? `${rawDue}T10:00:00` : rawDue);
  if (Number.isNaN(dueAt.getTime())) return;
  await prisma.suiviRdv.create({
    data: {
      patientId,
      motif,
      dueAt,
      assigneId: strField(formData, "assigneId"),
    },
  });
  revalidatePath(`/patients/${patientId}`);
}

export async function mergePatientsAction(formData: FormData) {
  const targetId = String(formData.get("targetId") ?? "");
  const sourceId = String(formData.get("sourceId") ?? "");
  if (!targetId || !sourceId || targetId === sourceId) return;
  await mergePatients(sourceId, targetId);
  revalidatePath("/patients");
  revalidatePath(`/patients/${targetId}`);
}

export async function markSuiviDone(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const patientId = String(formData.get("patientId") ?? "");
  if (!id) return;
  await prisma.suiviRdv.update({
    where: { id },
    data: { status: "done", doneAt: new Date() },
  });
  if (patientId) revalidatePath(`/patients/${patientId}`);
}
