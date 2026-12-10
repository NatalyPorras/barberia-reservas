// Lo que devuelve la API a las rutas del panel.
import type { EstadoCita } from "@/lib/api";

export type Rol = "ADMIN" | "STAFF";

export interface UsuarioPanel {
  id: string;
  name: string;
  email: string;
  role: Rol;
  /** El profesional que maneja (barberos). */
  professionalId: string | null;
}

export interface CitaPanel {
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
  clientPhone: string;
  clientEmail: string;
  cancelledAt: string | null;
  createdAt: string;
}

export interface ProfesionalPanel {
  id: string;
  name: string;
  photoUrl: string | null;
  bio: string | null;
  active: boolean;
  userId: string | null;
}

export interface Tramo {
  dayOfWeek: number;
  startMinute: number;
  endMinute: number;
}

export interface DiaLibre {
  id: string;
  startsAt: string;
  endsAt: string;
  reason: string | null;
}

export interface FichaProfesional extends ProfesionalPanel {
  user: { id: string; name: string; email: string } | null;
  workingHours: (Tramo & { id: string })[];
  timeOff: DiaLibre[];
}

export interface ServicioPanel {
  id: string;
  name: string;
  description: string | null;
  durationMinutes: number;
  priceCents: number;
  active: boolean;
}

export interface Resumen {
  date: string;
  today: {
    bookings: number;
    confirmed: number;
    done: number;
    noShow: number;
    cancelled: number;
    next: {
      id: string;
      time: string;
      clientName: string;
      service: string;
      professional: string;
    }[];
  };
  week: {
    from: string;
    to: string;
    bookings: number;
    estimatedIncomeCents: number;
    earnedIncomeCents: number;
    noShows: number;
  };
  topService: { id: string; name: string; bookings: number } | null;
  byProfessional: {
    id: string;
    name: string;
    bookings: number;
    estimatedIncomeCents: number;
  }[];
}

/** Lo que devuelve cada acción del panel al formulario que la llamó. */
export type Resultado<T = undefined> =
  | { ok: true; datos: T; mensaje?: string }
  | {
      ok: false;
      error: string;
      /** El horario ya lo tomó otra cita (409). */
      ocupado?: boolean;
    };

/** Estados de una cita, con los nombres que usa la API. */
export type EstadoCitaPanel = EstadoCita;
