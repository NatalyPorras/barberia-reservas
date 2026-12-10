import { ForbiddenException } from "@nestjs/common";
import { Role } from "../generated/prisma/client.js";
import type { AuthUser } from "./auth.decorators.js";

// ADMIN ve y maneja todo. STAFF solo la agenda de su propio profesional.

/** Profesional al que se limita una consulta: undefined = todos. */
export function scopeProfessional(user: AuthUser, requested?: string) {
  if (user.role === Role.ADMIN) return requested;
  if (!user.professionalId) {
    throw new ForbiddenException("Tu usuario no tiene una agenda asignada.");
  }
  if (requested && requested !== user.professionalId) {
    throw new ForbiddenException("Solo puedes ver tu propia agenda.");
  }
  return user.professionalId;
}

/** Lanza 403 si el usuario no puede tocar la agenda de ese profesional. */
export function assertCanManage(user: AuthUser, professionalId: string) {
  if (user.role === Role.ADMIN) return;
  if (user.professionalId !== professionalId) {
    throw new ForbiddenException("Solo puedes cambiar tu propia agenda.");
  }
}
