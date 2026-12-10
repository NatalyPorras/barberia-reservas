import { randomBytes } from "node:crypto";
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { AvailabilityService } from "../availability/availability.service.js";
import { SLOT_STEP_MINUTES } from "../availability/slots.js";
import { formatMinute, utcToZoned } from "../common/business-time.js";
import { BookingStatus, type Prisma } from "../generated/prisma/client.js";
import { PrismaService } from "../prisma/prisma.service.js";
import type { CreateBookingInput } from "./bookings.schemas.js";

const bookingInclude = {
  service: { select: { id: true, name: true, durationMinutes: true } },
  professional: { select: { id: true, name: true, photoUrl: true } },
} satisfies Prisma.BookingInclude;

type BookingWithRelations = Prisma.BookingGetPayload<{
  include: typeof bookingInclude;
}>;

/** Lo que ve el cliente de su cita. El token solo va al crearla. */
export function toPublicBooking(
  booking: BookingWithRelations,
  { includeToken = false } = {},
) {
  const { date, minuteOfDay } = utcToZoned(booking.startsAt);
  return {
    id: booking.id,
    status: booking.status,
    startsAt: booking.startsAt.toISOString(),
    endsAt: booking.endsAt.toISOString(),
    date,
    time: formatMinute(minuteOfDay),
    service: { ...booking.service, priceCents: booking.priceCents },
    professional: booking.professional,
    clientName: booking.clientName,
    ...(includeToken && { cancelToken: booking.cancelToken }),
  };
}

/** El horario dejó de estar libre entre que se mostró y se pidió. */
class SlotUnavailableError extends Error {}

/** La base rechazó la cita por la restricción Booking_no_overlap (23P01). */
export function isOverlapViolation(error: unknown) {
  if (!(error instanceof Error)) return false;
  const meta = (error as { meta?: unknown }).meta;
  const text = `${error.message} ${JSON.stringify(meta ?? {})}`;
  return text.includes("Booking_no_overlap") || text.includes("23P01");
}

@Injectable()
export class BookingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly availability: AvailabilityService,
  ) {}

  async create(input: CreateBookingInput) {
    const service = await this.prisma.service.findFirst({
      where: { id: input.serviceId, active: true },
    });
    if (!service) throw new NotFoundException("No encontramos ese servicio.");

    const { date, minuteOfDay } = utcToZoned(input.start);
    if (
      minuteOfDay % SLOT_STEP_MINUTES !== 0 ||
      input.start.getTime() % 60_000 !== 0
    ) {
      throw new BadRequestException("Elige uno de los horarios disponibles.");
    }
    if (!this.availability.isBookableDate(date)) {
      throw new BadRequestException(
        "Puedes reservar desde hoy hasta dentro de 30 días.",
      );
    }

    const start = input.start;
    const end = new Date(start.getTime() + service.durationMinutes * 60_000);

    for (const professionalId of await this.candidates(input, date)) {
      try {
        const booking = await this.prisma.$transaction(async (tx) => {
          // Bloquea la agenda de este profesional hasta terminar: otra reserva
          // para él espera aquí y luego ve esta cita al revisar los horarios.
          await tx.$queryRaw`SELECT "id" FROM "Professional" WHERE "id" = ${professionalId} FOR UPDATE`;

          const slots = await this.availability.slotsForProfessional(
            tx,
            professionalId,
            date,
            service.durationMinutes,
          );
          if (!slots.some((slot) => slot.getTime() === start.getTime())) {
            throw new SlotUnavailableError();
          }

          return tx.booking.create({
            data: {
              serviceId: service.id,
              professionalId,
              clientName: input.clientName,
              clientPhone: input.clientPhone,
              clientEmail: input.clientEmail,
              startsAt: start,
              endsAt: end,
              priceCents: service.priceCents,
              cancelToken: randomBytes(24).toString("base64url"),
            },
            include: bookingInclude,
          });
        });
        return toPublicBooking(booking, { includeToken: true });
      } catch (error) {
        // Ocupado: con "cualquiera" se prueba con el siguiente profesional.
        if (
          error instanceof SlotUnavailableError ||
          isOverlapViolation(error)
        ) {
          continue;
        }
        throw error;
      }
    }

    throw new ConflictException(
      "Ese horario acaba de ocuparse. Elige otro, por favor.",
    );
  }

  /** A quién intentar asignar la cita, en orden. */
  private async candidates(input: CreateBookingInput, date: string) {
    if (input.professionalId) {
      const professional = await this.prisma.professional.findFirst({
        where: { id: input.professionalId, active: true },
        select: { id: true },
      });
      if (!professional) {
        throw new NotFoundException("No encontramos a ese profesional.");
      }
      return [professional.id];
    }

    // "Cualquiera": primero quien tenga menos citas ese día, para repartir.
    const day = this.availability.dayBounds(date);
    const professionals = await this.prisma.professional.findMany({
      where: { active: true },
      select: {
        id: true,
        _count: {
          select: {
            bookings: {
              where: {
                status: { not: BookingStatus.CANCELLED },
                startsAt: { gte: day.start, lt: day.end },
              },
            },
          },
        },
      },
    });
    return professionals
      .sort(
        (a, b) =>
          a._count.bookings - b._count.bookings || a.id.localeCompare(b.id),
      )
      .map((p) => p.id);
  }

  async findByToken(token: string) {
    const booking = await this.prisma.booking.findUnique({
      where: { cancelToken: token },
      include: bookingInclude,
    });
    if (!booking) {
      throw new NotFoundException(
        "No encontramos esa cita. Revisa el enlace del correo.",
      );
    }
    return booking;
  }

  async cancelByToken(token: string, now = new Date()) {
    const booking = await this.findByToken(token);
    if (booking.status === BookingStatus.CANCELLED) {
      return toPublicBooking(booking); // cancelar dos veces no es un error
    }
    if (booking.status !== BookingStatus.CONFIRMED || booking.startsAt <= now) {
      throw new ConflictException(
        "Esta cita ya pasó, así que no se puede cancelar.",
      );
    }

    // Solo cambia si sigue confirmada, por si el panel la tocó a la vez.
    await this.prisma.booking.updateMany({
      where: { id: booking.id, status: BookingStatus.CONFIRMED },
      data: { status: BookingStatus.CANCELLED, cancelledAt: now },
    });
    return toPublicBooking(await this.findByToken(token));
  }
}
