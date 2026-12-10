import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { ErrorApi, pedir } from "@/lib/api";
import type { UsuarioPanel } from "./tipos";

// La sesión del panel es el token de la API, guardado en una cookie que el
// navegador no puede leer (httpOnly). Las páginas y acciones del panel llaman
// a la API desde el servidor de Next con ese token.

export const COOKIE_SESION = "filo_sesion";
/** Igual que la duración del token en la API. */
export const DURACION_SESION = 12 * 60 * 60;

export async function leerToken() {
  return (await cookies()).get(COOKIE_SESION)?.value;
}

/** Llama a la API con la sesión. Sin sesión o vencida, manda a entrar. */
export async function apiPanel<T>(
  ruta: string,
  init?: RequestInit,
): Promise<T> {
  const token = await leerToken();
  if (!token) redirect("/panel/entrar");
  try {
    return await pedir<T>(ruta, {
      ...init,
      cache: "no-store",
      headers: { Authorization: `Bearer ${token}`, ...init?.headers },
    });
  } catch (error) {
    if (error instanceof ErrorApi && error.status === 401) {
      redirect("/panel/entrar?vencida=1");
    }
    throw error;
  }
}

/** Quién usa el panel. Se pide una vez por visita aunque lo usen varias partes. */
export const usuarioActual = cache(() => apiPanel<UsuarioPanel>("/auth/me"));

/** Para páginas solo de administración: el resto vuelve al resumen. */
export async function exigirAdmin() {
  const usuario = await usuarioActual();
  if (usuario.role !== "ADMIN") redirect("/panel");
  return usuario;
}
