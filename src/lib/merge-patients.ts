import { prisma } from "./db";

// Fusion de deux dossiers patients (cas typique : l'IA a créé un doublon).
// Tout l'historique du dossier source est réattribué à la cible, les champs
// vides de la cible sont complétés depuis la source, puis la source est
// archivée (conservée pour l'audit, masquée des listes).

export type MergeResult = {
  target: { id: string; nom: string; prenom: string };
  source: { id: string; nom: string; prenom: string };
  moved: {
    ordonnances: number;
    visites: number;
    constantes: number;
    commentaires: number;
    suiviRdvs: number;
  };
  filledFields: string[];
};

const FILLABLE_FIELDS = [
  "numeroSecuFictif",
  "telephoneMobile",
  "telephoneFixe",
  "email",
  "adresse",
  "ville",
  "codePostal",
  "groupeSanguin",
  "poidsKg",
  "tailleCm",
  "medecinTraitantId",
] as const;

export async function mergePatients(
  sourceId: string,
  targetId: string,
): Promise<MergeResult> {
  if (!sourceId || !targetId) {
    throw new Error("Identifiants source et cible requis");
  }
  if (sourceId === targetId) {
    throw new Error("Impossible de fusionner un dossier avec lui-même");
  }

  return prisma.$transaction(async (tx) => {
    const [source, target] = await Promise.all([
      tx.patient.findUnique({ where: { id: sourceId } }),
      tx.patient.findUnique({ where: { id: targetId } }),
    ]);
    if (!source) throw new Error(`Dossier source ${sourceId} introuvable`);
    if (!target) throw new Error(`Dossier cible ${targetId} introuvable`);
    if (source.archivedAt) {
      throw new Error("Le dossier source est déjà archivé (fusionné ?)");
    }

    const [ordonnances, visites, constantes, commentaires, suiviRdvs] =
      await Promise.all([
        tx.ordonnance.updateMany({
          where: { patientId: sourceId },
          data: { patientId: targetId },
        }),
        tx.visit.updateMany({
          where: { patientId: sourceId },
          data: { patientId: targetId },
        }),
        tx.constante.updateMany({
          where: { patientId: sourceId },
          data: { patientId: targetId },
        }),
        tx.commentaire.updateMany({
          where: { patientId: sourceId },
          data: { patientId: targetId },
        }),
        tx.suiviRdv.updateMany({
          where: { patientId: sourceId },
          data: { patientId: targetId },
        }),
      ]);

    // Complète les champs vides de la cible depuis le doublon.
    const fill: Record<string, unknown> = {};
    for (const f of FILLABLE_FIELDS) {
      if (target[f] == null && source[f] != null) fill[f] = source[f];
    }
    const filledFields = Object.keys(fill);

    // Le n° de sécu est unique : on le libère côté source avant de le poser
    // sur la cible.
    if (fill.numeroSecuFictif != null) {
      await tx.patient.update({
        where: { id: sourceId },
        data: { numeroSecuFictif: null },
      });
    }
    if (filledFields.length > 0) {
      await tx.patient.update({ where: { id: targetId }, data: fill });
    }
    await tx.patient.update({
      where: { id: sourceId },
      data: { archivedAt: new Date() },
    });

    return {
      target: { id: target.id, nom: target.nom, prenom: target.prenom },
      source: { id: source.id, nom: source.nom, prenom: source.prenom },
      moved: {
        ordonnances: ordonnances.count,
        visites: visites.count,
        constantes: constantes.count,
        commentaires: commentaires.count,
        suiviRdvs: suiviRdvs.count,
      },
      filledFields,
    };
  });
}
