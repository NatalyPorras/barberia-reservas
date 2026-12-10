// Cálculo puro de horarios libres: sin base de datos, fácil de probar.
import { zonedToUtc } from "../common/business-time.js";

/** Los horarios se ofrecen cada 15 minutos. */
export const SLOT_STEP_MINUTES = 15;
/** No se puede reservar con menos de 30 minutos de anticipación. */
export const MIN_NOTICE_MINUTES = 30;
/** Se puede reservar desde hoy hasta 30 días después. */
export const BOOKING_WINDOW_DAYS = 30;

export interface Interval {
  start: Date;
  end: Date;
}

export interface WorkingRange {
  /** Minutos desde medianoche, hora de Lima. */
  startMinute: number;
  endMinute: number;
}

export interface SlotInput {
  /** Día en hora de Lima, AAAA-MM-DD. */
  date: string;
  durationMinutes: number;
  /** Tramos de atención de ese día de la semana. */
  workingHours: WorkingRange[];
  /** Citas activas y días libres que se cruzan con ese día. */
  busy: Interval[];
  /** Ningún horario puede empezar antes de este instante. */
  notBefore: Date;
  stepMinutes?: number;
}

export function overlaps(a: Interval, b: Interval) {
  return a.start < b.end && b.start < a.end;
}

/** Inicios posibles (en UTC), ordenados y sin repetir. */
export function computeSlots({
  date,
  durationMinutes,
  workingHours,
  busy,
  notBefore,
  stepMinutes = SLOT_STEP_MINUTES,
}: SlotInput): Date[] {
  if (durationMinutes <= 0) return [];
  const starts = new Set<number>();

  for (const { startMinute, endMinute } of workingHours) {
    // El primer horario cae en un múltiplo del paso: 10:05 → 10:15.
    const first = Math.ceil(startMinute / stepMinutes) * stepMinutes;
    for (
      let minute = first;
      minute + durationMinutes <= endMinute;
      minute += stepMinutes
    ) {
      const slot = {
        start: zonedToUtc(date, minute),
        end: zonedToUtc(date, minute + durationMinutes),
      };
      if (slot.start < notBefore) continue;
      if (busy.some((interval) => overlaps(slot, interval))) continue;
      starts.add(slot.start.getTime());
    }
  }

  return [...starts].sort((a, b) => a - b).map((time) => new Date(time));
}
