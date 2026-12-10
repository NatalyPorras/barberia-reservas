// Cliente de la API de Barbería Filo. Lo usan el servidor y el navegador.
export const API_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000"
).replace(/\/$/, "");

export interface Servicio {
  id: string;
  name: string;
  description: string | null;
  durationMinutes: number;
  priceCents: number;
}

export interface Profesional {
  id: string;
  name: string;
  photoUrl: string | null;
  bio: string | null;
}

export interface Horario {
  start: string;
  time: string;
  professionalIds: string[];
}

export interface Disponibilidad {
  date: string;
  serviceId: string;
  durationMinutes: number;
  slots: Horario[];
}

export interface DisponibilidadDias {
  serviceId: string;
  durationMinutes: number;
  days: { date: string; slots: Horario[] }[];
}

export type EstadoCita = "CONFIRMED" | "CANCELLED" | "DONE" | "NO_SHOW";

export interface CitaPublica {
  id: string;
  status: EstadoCita;
  startsAt: string;
  endsAt: string;
  date: string;
  time: string;
  endTime: string;
  service: {
    id: string;
    name: string;
    durationMinutes: number;
    priceCents: number;
  };
  professional: { id: string; name: string; photoUrl: string | null };
  clientName: string;
  cancelToken?: string;
}

/** Error con el mensaje de la API, listo para mostrar. */
export class ErrorApi extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function pedir<T>(ruta: string, init?: RequestInit): Promise<T> {
  let respuesta: Response;
  try {
    respuesta = await fetch(`${API_URL}${ruta}`, {
      ...init,
      headers: { "Content-Type": "application/json", ...init?.headers },
    });
  } catch {
    throw new ErrorApi(
      0,
      "No pudimos conectarnos. Revisa tu internet e inténtalo de nuevo.",
    );
  }
  const cuerpo = (await respuesta.json().catch(() => null)) as
    (T & { message?: string | string[] }) | null;
  if (!respuesta.ok) {
    const mensaje = cuerpo?.message;
    throw new ErrorApi(
      respuesta.status,
      Array.isArray(mensaje)
        ? mensaje.map((m) => m.replace(/^\w+: /, "")).join(" ")
        : (mensaje ?? "Algo salió mal. Inténtalo de nuevo en un momento."),
    );
  }
  return cuerpo as T;
}
