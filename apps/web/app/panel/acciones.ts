"use server";

import { refresh, updateTag } from "next/cache";
import { cookies } from "next/headers";
import { redirect, unstable_rethrow } from "next/navigation";
import { type CitaPublica, ErrorApi, pedir } from "@/lib/api";
import { TAG_CATALOGO } from "@/lib/catalogo";
import { apiPanel, COOKIE_SESION, DURACION_SESION } from "@/lib/panel/sesion";
import type {
  CitaPanel,
  EstadoCitaPanel,
  ProfesionalPanel,
  Resultado,
  ServicioPanel,
  Tramo,
  UsuarioPanel,
} from "@/lib/panel/tipos";

/** Corre la acción, vuelve a pintar la página y devuelve el error legible. */
async function ejecutar<T>(
  accion: () => Promise<T>,
  { mensaje, catalogo = false }: { mensaje?: string; catalogo?: boolean } = {},
): Promise<Resultado<T>> {
  try {
    const datos = await accion();
    // Servicios y equipo también se ven en la web pública.
    if (catalogo) updateTag(TAG_CATALOGO);
    refresh();
    return { ok: true, datos, mensaje };
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof ErrorApi) {
      return { ok: false, error: error.message, ocupado: error.status === 409 };
    }
    return {
      ok: false,
      error: "Algo salió mal. Inténtalo de nuevo en un momento.",
    };
  }
}

const json = (cuerpo: unknown) => JSON.stringify(cuerpo);

// ---------- Sesión ----------

/**
 * El navegador inicia sesión directo con la API (así el límite de intentos
 * cuenta por persona) y entrega aquí el token, que queda en una cookie httpOnly.
 */
export async function abrirSesion(
  token: string,
  volver?: string,
): Promise<Resultado> {
  try {
    await pedir<UsuarioPanel>("/auth/me", {
      cache: "no-store",
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    return {
      ok: false,
      error: "No pudimos iniciar la sesión. Inténtalo de nuevo.",
    };
  }
  (await cookies()).set(COOKIE_SESION, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: DURACION_SESION,
  });
  // Solo se vuelve a páginas del panel, nunca a otra dirección.
  redirect(volver?.startsWith("/panel/") ? volver : "/panel");
}

/** Borra la cookie; el botón de salir luego recarga la página completa. */
export async function olvidarSesion() {
  (await cookies()).delete(COOKIE_SESION);
}

/** Para el formulario sin JavaScript. */
export async function cerrarSesion() {
  await olvidarSesion();
  redirect("/panel/entrar");
}

// ---------- Citas ----------

export async function cambiarEstado(id: string, status: EstadoCitaPanel) {
  const mensajes: Record<EstadoCitaPanel, string> = {
    CONFIRMED: "La cita volvió a quedar confirmada.",
    CANCELLED: "Cita cancelada. Le avisamos al cliente por correo.",
    DONE: "Marcada como atendida.",
    NO_SHOW: "Marcada como «no vino».",
  };
  return ejecutar(
    () =>
      apiPanel<CitaPanel>(`/bookings/${id}`, {
        method: "PATCH",
        body: json({ status }),
      }),
    { mensaje: mensajes[status] },
  );
}

export async function moverCita(
  id: string,
  cambio: { start: string; professionalId: string },
) {
  return ejecutar(
    () =>
      apiPanel<CitaPanel>(`/bookings/${id}`, {
        method: "PATCH",
        body: json(cambio),
      }),
    { mensaje: "Cita movida. Le avisamos al cliente por correo." },
  );
}

export async function crearCita(datos: {
  serviceId: string;
  professionalId: string;
  start: string;
  clientName: string;
  clientPhone: string;
  clientEmail: string;
}) {
  return ejecutar(
    () =>
      apiPanel<CitaPublica>("/bookings", { method: "POST", body: json(datos) }),
    { mensaje: "Cita creada. Le enviamos la confirmación al cliente." },
  );
}

// ---------- Servicios ----------

export async function guardarServicio(
  id: string | null,
  datos: Omit<ServicioPanel, "id">,
) {
  return ejecutar(
    () =>
      apiPanel<ServicioPanel>(id ? `/services/${id}` : "/services", {
        method: id ? "PATCH" : "POST",
        body: json(datos),
      }),
    {
      mensaje: id ? "Servicio actualizado." : "Servicio creado.",
      catalogo: true,
    },
  );
}

export async function activarServicio(id: string, active: boolean) {
  return ejecutar(
    () =>
      apiPanel<ServicioPanel>(`/services/${id}`, {
        method: "PATCH",
        body: json({ active }),
      }),
    {
      mensaje: active
        ? "El servicio vuelve a verse en la web."
        : "El servicio ya no se puede reservar.",
      catalogo: true,
    },
  );
}

export async function borrarServicio(id: string) {
  const resultado = await ejecutar(
    () =>
      apiPanel<{ result: "deleted" | "deactivated" }>(`/services/${id}`, {
        method: "DELETE",
      }),
    { catalogo: true },
  );
  if (resultado.ok) {
    resultado.mensaje =
      resultado.datos.result === "deleted"
        ? "Servicio borrado."
        : "Tenía citas, así que lo desactivamos para no perder el historial.";
  }
  return resultado;
}

// ---------- Equipo ----------

export async function guardarProfesional(
  id: string | null,
  datos: Pick<ProfesionalPanel, "name" | "bio" | "photoUrl" | "active">,
) {
  return ejecutar(
    () =>
      apiPanel<ProfesionalPanel>(
        id ? `/professionals/${id}` : "/professionals",
        {
          method: id ? "PATCH" : "POST",
          body: json(datos),
        },
      ),
    {
      mensaje: id ? "Datos guardados." : "Profesional agregado.",
      catalogo: true,
    },
  );
}

export async function borrarProfesional(id: string) {
  const resultado = await ejecutar(
    () =>
      apiPanel<{ result: "deleted" | "deactivated" }>(`/professionals/${id}`, {
        method: "DELETE",
      }),
    { catalogo: true },
  );
  if (resultado.ok) {
    resultado.mensaje =
      resultado.datos.result === "deleted"
        ? "Profesional borrado."
        : "Tenía citas, así que lo desactivamos para no perder el historial.";
  }
  return resultado;
}

export async function guardarHorario(professionalId: string, ranges: Tramo[]) {
  return ejecutar(
    () =>
      apiPanel<Tramo[]>(`/professionals/${professionalId}/working-hours`, {
        method: "PUT",
        body: json({ ranges }),
      }),
    { mensaje: "Horario guardado." },
  );
}

export async function agregarDiaLibre(
  professionalId: string,
  datos: { startsAt: string; endsAt: string; reason: string | null },
) {
  return ejecutar(
    () =>
      apiPanel<{
        conflictingBookings: {
          id: string;
          clientName: string;
          date: string;
          time: string;
        }[];
      }>(`/professionals/${professionalId}/time-off`, {
        method: "POST",
        body: json(datos),
      }),
    { mensaje: "Día libre agregado." },
  );
}

export async function quitarDiaLibre(id: string) {
  return ejecutar(() => apiPanel(`/time-off/${id}`, { method: "DELETE" }), {
    mensaje: "Día libre quitado.",
  });
}
