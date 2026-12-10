import { Injectable, NotFoundException } from "@nestjs/common";
import {
  addDays,
  dayOfWeek,
  formatMinute,
  todayInZone,
  utcToZoned,
  zonedToUtc,
} from "../common/business-time.js";
import { BookingStatus } from "../generated/prisma/client.js";
import { PrismaService } from "../prisma/prisma.service.js";
import type { Db } from "../prisma/prisma.types.js";
import {
  BOOKING_WINDOW_DAYS,
  computeSlots,
  MIN_NOTICE_MINUTES,
} from "./slots.js";

export interface SlotsOptions {
  professionalId: string;
  date: string;
  durationMinutes: number;
  /** Cita que se está moviendo: no cuenta como ocupada. */
  excludeBookingId?: string;
  /** El panel puede reservar sin anticipación (por ejemplo, alguien que llega sin cita). */
  minNoticeMinutes?: number;
  now?: Date;
}

export interface AvailabilityQuery {
  serviceId: string;
  /** Sin profesional = "cualquiera". */
  professionalId?: string;
  date: string;
}

export interface AvailabilityRangeQuery {
  serviceId: string;
  professionalId?: string;
  from: string;
  days: number;
}

@Injectable()
export class AvailabilityService {
  constructor(private readonly prisma: PrismaService) {}

  /** Se reserva desde hoy hasta dentro de 30 días (hora de Lima). */
  isBookableDate(date: string, now = new Date()) {
    const today = todayInZone(now);
    return date >= today && date <= addDays(today, BOOKING_WINDOW_DAYS);
  }

  /** Límites UTC de un día de Lima. */
  dayBounds(date: string) {
    return { start: zonedToUtc(date, 0), end: zonedToUtc(addDays(date, 1), 0) };
  }

  /**
   * Horarios libres de un profesional en un día. Recibe `db` para poder
   * correr dentro de la transacción que crea la reserva.
   */
  async slotsForProfessional(
    db: Db,
    {
      professionalId,
      date,
      durationMinutes,
      excludeBookingId,
      minNoticeMinutes = MIN_NOTICE_MINUTES,
      now = new Date(),
    }: SlotsOptions,
  ) {
    const day = this.dayBounds(date);
    const workingHours = await db.workingHours.findMany({
      where: { professionalId, dayOfWeek: dayOfWeek(date) },
      select: { startMinute: true, endMinute: true },
    });
    if (workingHours.length === 0) return [];

    const crosses = { startsAt: { lt: day.end }, endsAt: { gt: day.start } };
    const timeOff = await db.timeOff.findMany({
      where: { professionalId, ...crosses },
      select: { startsAt: true, endsAt: true },
    });
    const bookings = await db.booking.findMany({
      where: {
        professionalId,
        status: { not: BookingStatus.CANCELLED },
        // Al mover una cita, ella misma no ocupa el horario.
        ...(excludeBookingId && { id: { not: excludeBookingId } }),
        ...crosses,
      },
      select: { startsAt: true, endsAt: true },
    });

    return computeSlots({
      date,
      durationMinutes,
      workingHours,
      busy: [...timeOff, ...bookings].map((b) => ({
        start: b.startsAt,
        end: b.endsAt,
      })),
      notBefore: new Date(now.getTime() + minNoticeMinutes * 60_000),
    });
  }

  /** Horarios de un día, con qué profesionales tienen libre cada uno. */
  async getAvailability({ date, ...query }: AvailabilityQuery) {
    const range = await this.getAvailabilityRange({
      ...query,
      from: date,
      days: 1,
    });
    return {
      date,
      serviceId: range.serviceId,
      durationMinutes: range.durationMinutes,
      slots: range.days[0].slots,
    };
  }

  /**
   * Horarios de varios días seguidos (la web muestra dos semanas). Hace tres
   * consultas para todo el rango y calcula los horarios en memoria.
   */
  async getAvailabilityRange({
    serviceId,
    professionalId,
    from,
    days,
  }: AvailabilityRangeQuery) {
    const service = await this.prisma.service.findFirst({
      where: { id: serviceId, active: true },
      select: { id: true, durationMinutes: true },
    });
    if (!service) throw new NotFoundException("No encontramos ese servicio.");

    const professionals = await this.prisma.professional.findMany({
      where: { active: true, ...(professionalId && { id: professionalId }) },
      select: {
        id: true,
        workingHours: {
          select: { dayOfWeek: true, startMinute: true, endMinute: true },
        },
      },
      orderBy: { createdAt: "asc" },
    });
    if (professionalId && professionals.length === 0) {
      throw new NotFoundException("No encontramos a ese profesional.");
    }

    const now = new Date();
    const dates = Array.from({ length: days }, (_, i) =>
      addDays(from, i),
    ).filter((date) => this.isBookableDate(date, now));
    const busyByProfessional = new Map<string, { start: Date; end: Date }[]>();
    if (dates.length > 0) {
      const range = {
        professionalId: { in: professionals.map((p) => p.id) },
        startsAt: { lt: this.dayBounds(dates[dates.length - 1]).end },
        endsAt: { gt: this.dayBounds(dates[0]).start },
      };
      const select = { professionalId: true, startsAt: true, endsAt: true };
      const [timeOff, bookings] = await Promise.all([
        this.prisma.timeOff.findMany({ where: range, select }),
        this.prisma.booking.findMany({
          where: { ...range, status: { not: BookingStatus.CANCELLED } },
          select,
        }),
      ]);
      for (const b of [...timeOff, ...bookings]) {
        const list = busyByProfessional.get(b.professionalId) ?? [];
        list.push({ start: b.startsAt, end: b.endsAt });
        busyByProfessional.set(b.professionalId, list);
      }
    }

    const notBefore = new Date(now.getTime() + MIN_NOTICE_MINUTES * 60_000);
    const slotsByDate = new Map(
      dates.map((date) => {
        const byStart = new Map<number, string[]>();
        for (const professional of professionals) {
          const slots = computeSlots({
            date,
            durationMinutes: service.durationMinutes,
            workingHours: professional.workingHours.filter(
              (h) => h.dayOfWeek === dayOfWeek(date),
            ),
            busy: busyByProfessional.get(professional.id) ?? [],
            notBefore,
          });
          for (const slot of slots) {
            const ids = byStart.get(slot.getTime()) ?? [];
            ids.push(professional.id);
            byStart.set(slot.getTime(), ids);
          }
        }
        return [date, toSlotList(byStart)] as const;
      }),
    );

    return {
      serviceId: service.id,
      durationMinutes: service.durationMinutes,
      // Los días fuera de la ventana de reserva salen sin horarios.
      days: Array.from({ length: days }, (_, i) => {
        const date = addDays(from, i);
        return { date, slots: slotsByDate.get(date) ?? [] };
      }),
    };
  }
}

function toSlotList(byStart: Map<number, string[]>) {
  return [...byStart.entries()]
    .sort(([a], [b]) => a - b)
    .map(([time, professionalIds]) => {
      const start = new Date(time);
      return {
        start: start.toISOString(),
        time: formatMinute(utcToZoned(start).minuteOfDay),
        professionalIds,
      };
    });
}
