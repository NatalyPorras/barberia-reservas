import {
  createParamDecorator,
  type ExecutionContext,
  SetMetadata,
} from "@nestjs/common";
import type { Request } from "express";
import type { Role } from "../generated/prisma/client.js";

/** Quién hizo la petición, si mandó un token válido. */
export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  /** El profesional vinculado, para el rol STAFF. */
  professionalId: string | null;
}

export type AuthRequest = Request & { user?: AuthUser };

export const IS_PUBLIC = "isPublic";
export const ROLES = "roles";

/** La ruta no exige iniciar sesión (aunque si llega un token, se lee). */
export const Public = () => SetMetadata(IS_PUBLIC, true);

/** Solo estos roles pueden usar la ruta. Sin @Roles basta con iniciar sesión. */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES, roles);

/** El usuario de la petición (undefined en rutas públicas sin token). */
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext) =>
    context.switchToHttp().getRequest<AuthRequest>().user,
);
