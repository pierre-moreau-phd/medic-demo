import { prisma } from "./db.js";

export type Role = "medecin" | "ide" | "psad_admin" | "secretaire";

export class RbacError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RbacError";
  }
}

export type AuthenticatedUser = {
  id: string;
  role: Role;
  civilite: string;
  nom: string;
  prenom: string;
};

/**
 * Loads a user by id and verifies their role is one of the allowed roles.
 * Throws RbacError if the user is not found or the role is not allowed.
 */
export async function requireUserWithRole(
  userId: string,
  allowedRoles: Role[],
): Promise<AuthenticatedUser> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, role: true, civilite: true, nom: true, prenom: true },
  });
  if (!user) {
    throw new RbacError(`Utilisateur ${userId} introuvable`);
  }
  if (!allowedRoles.includes(user.role as Role)) {
    throw new RbacError(
      `Action refusée : ${user.civilite} ${user.prenom} ${user.nom} a le rôle '${user.role}', or l'un de ces rôles est requis : ${allowedRoles.join(", ")}.`,
    );
  }
  return user as AuthenticatedUser;
}
