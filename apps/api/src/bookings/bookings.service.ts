import { randomBytes } from "node:crypto";
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { AuthUser } from "../auth/auth.decorators.js";
import { assertCanManage, scopeProfessional } from "../auth/permissions.js";
import { AvailabilityService } from "../availability/availability.service.js";
import { SLOT_STEP_MINUTES } from "../availability/slots.js";
import { formatMinute, utcToZoned } from "../common/business-time.js";
import { BookingStatus, type Prisma } from "../generated/prisma/client.js";
import { bookingEmail, type BookingEmailKind } from "../mail/booking-emails.js";
import { MailService } from "../mail/mail.service.js";
import { PrismaService } from "../prisma/prisma.service.js";
import type {
  CreateBookingInput,
  ListBookingsQuery,
  UpdateBookingInput,
} from "./bookings.schemas.js";

const bookingInclude = {
  service: { select: { id: true, name: true, durationMinutes: true } },
  professional: { select: { id: true, name: true, photoUrl: true } },
} satisfies Prisma.BookingInclude;

type BookingWithRelations = Prisma.BookingGetPayload<{
  include: typeof bookingInclude;
}>;

function timing(booking: BookingWithRelations) {
  const start = utcToZoned(booking.startsAt);
  return {
    startsAt: booking.startsAt.toISOString(),
    endsAt: booking.endsAt.toISOString(),
    date: start.date,
    time: formatMinute(start.minuteOfDay),
    endTime: formatMinute(utcToZoned(booking.endsAt).minuteOfDay),
  };
}

/** Lo que ve el cliente de su cita. El token solo va al crearla. */
export function toPublicBooking(
  booking: BookingWithRelations,
  { includeToken = false } = {},
) {
  return {
    id: booking.id,
    status: booking.status,
    ...timing(booking),
    service: { ...booking.service, priceCents: booking.priceCents },
    professional: booking.professional,
    clientName: booking.clientName,
    ...(includeToken && { cancelToken: booking.cancelToken }),
  };
}

/** Lo que ve el panel: incluye los datos de contacto. */
export function toAdminBooking(booking: BookingWithRelations) {
  return {
    ...toPublicBooking(booking),
    clientPhone: booking.clientPhone,
    clientEmail: booking.clientEmail,
    cancelledAt: booking.cancelledAt?.toISOString() ?? null,
    createdAt: booking.createdAt.toISOString(),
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

const TAKEN = "Ese horario acaba de ocuparse. Elige otro, por favor.";

@Injectable()
export class BookingsService {
  private readonly webUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly availability: AvailabilityService,
    private readonly mail: MailService,
    config: ConfigService,
  ) {
    this.webUrl = config
      .get<string>("WEB_URL", "http://localhost:3000")
      .split(",")[0]
      .replace(/\/$/, "");
  }

  // ---------- Crear ----------

  /**
   * Reserva desde la web, o desde el panel si llega `user`: en ese caso no
   * hay anticipación mínima y un barbero solo reserva en su propia agenda.
   */
  async create(input: CreateBookingInput, user?: AuthUser) {
    const service = await this.prisma.service.findFirst({
      where: { id: input.serviceId, active: true },
    });
    if (!service) throw new NotFoundException("No encontramos ese servicio.");

    const date = this.assertValidStart(input.start);
    const professionalId = user
      ? (input.professionalId ?? scopeProfessional(user))
      : input.professionalId;
    if (user && professionalId) assertCanManage(user, professionalId);

    const candidates = await this.candidates(professionalId, date);
    for (const candidate of candidates) {
      try {
        const booking = await this.prisma.$transaction(async (tx) => {
          await this.lockAndCheck(tx, {
            professionalId: candidate,
            date,
            start: input.start,
            durationMinutes: service.durationMinutes,
            minNoticeMinutes: user ? 0 : undefined,
          });
          return tx.booking.create({
            data: {
              serviceId: service.id,
              professionalId: candidate,
              clientName: input.clientName,
              clientPhone: input.clientPhone,
              clientEmail: input.clientEmail,
              startsAt: input.start,
              endsAt: this.endOf(input.start, service.durationMinutes),
              priceCents: service.priceCents,
              cancelToken: randomBytes(24).toString("base64url"),
            },
            include: bookingInclude,
          });
        });
        this.notify("confirmed", booking);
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
    throw new ConflictException(TAKEN);
  }

  /** A quién intentar asignar la cita, en orden. */
  private async candidates(
    professionalId: string | null | undefined,
    date: string,
  ) {
    if (professionalId) {
      await this.assertActiveProfessional(professionalId);
      return [professionalId];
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

  private async assertActiveProfessional(id: string) {
    const professional = await this.prisma.professional.findFirst({
      where: { id, active: true },
      select: { id: true },
    });
    if (!professional) {
      throw new NotFoundException("No encontramos a ese profesional.");
    }
  }

  /**
   * Bloquea la agenda del profesional hasta que termine la transacción: otra
   * reserva para él espera aquí y luego ve esta cita al revisar los horarios.
   */
  private async lockAndCheck(
    tx: Prisma.TransactionClient,
    options: {
      professionalId: string;
      date: string;
      start: Date;
      durationMinutes: number;
      excludeBookingId?: string;
      minNoticeMinutes?: number;
    },
  ) {
    await tx.$queryRaw`SELECT "id" FROM "Professional" WHERE "id" = ${options.professionalId} FOR UPDATE`;
    const slots = await this.availability.slotsForProfessional(tx, options);
    if (!slots.some((slot) => slot.getTime() === options.start.getTime())) {
      throw new SlotUnavailableError();
    }
  }

  /** Revisa que el inicio caiga en un bloque y dentro de la ventana. */
  private assertValidStart(start: Date) {
    const { date, minuteOfDay } = utcToZoned(start);
    if (
      minuteOfDay % SLOT_STEP_MINUTES !== 0 ||
      start.getTime() % 60_000 !== 0
    ) {
      throw new BadRequestException("Elige uno de los horarios disponibles.");
    }
    if (!this.availability.isBookableDate(date)) {
      throw new BadRequestException(
        "Puedes reservar desde hoy hasta dentro de 30 días.",
      );
    }
    return date;
  }

  private endOf(start: Date, durationMinutes: number) {
    return new Date(start.getTime() + durationMinutes * 60_000);
  }

  // ---------- Panel ----------

  /** Agenda entre dos días (hora de Lima), ambos incluidos. */
  async list(query: ListBookingsQuery, user: AuthUser) {
    const professionalId = scopeProfessional(user, query.professionalId);
    const bookings = await this.prisma.booking.findMany({
      where: {
        startsAt: {
          gte: this.availability.dayBounds(query.from).start,
          lt: this.availability.dayBounds(query.to).end,
        },
        ...(professionalId && { professionalId }),
        ...(query.status && { status: query.status }),
      },
      include: bookingInclude,
      orderBy: [{ startsAt: "asc" }, { professionalId: "asc" }],
    });
    return bookings.map(toAdminBooking);
  }

  async update(id: string, input: UpdateBookingInput, user: AuthUser) {
    const booking = await this.prisma.booking.findUnique({
      where: { id },
      include: bookingInclude,
    });
    if (!booking) throw new NotFoundException("No encontramos esa cita.");
    assertCanManage(user, booking.professionalId);

    if (input.status) return this.changeStatus(booking, input.status);
    return this.move(booking, input, user);
  }

  private async changeStatus(
    booking: BookingWithRelations,
    status: BookingStatus,
    now = new Date(),
  ) {
    if (booking.status === status) return toAdminBooking(booking);

    if (status === BookingStatus.CANCELLED) {
      if (booking.status !== BookingStatus.CONFIRMED) {
        throw new ConflictException(
          "Solo se pueden cancelar citas confirmadas.",
        );
      }
      const updated = await this.prisma.booking.update({
        where: { id: booking.id },
        data: { status, cancelledAt: now },
        include: bookingInclude,
      });
      if (updated.startsAt > now) this.notify("cancelled", updated);
      return toAdminBooking(updated);
    }

    if (
      (status === BookingStatus.DONE || status === BookingStatus.NO_SHOW) &&
      booking.startsAt > now
    ) {
      throw new ConflictException(
        "Todavía no llega la hora de la cita: márcala cuando empiece.",
      );
    }

    // CONFIRMED desde CANCELLED reactiva la cita: la base revisa que el
    // horario siga libre. Desde DONE o NO_SHOW deshace una marca.
    try {
      const updated = await this.prisma.booking.update({
        where: { id: booking.id },
        data: {
          status,
          ...(booking.status === BookingStatus.CANCELLED && {
            cancelledAt: null,
          }),
        },
        include: bookingInclude,
      });
      return toAdminBooking(updated);
    } catch (error) {
      if (isOverlapViolation(error)) {
        throw new ConflictException(
          "Ese horario ya lo ocupa otra cita, así que no se puede reactivar.",
        );
      }
      throw error;
    }
  }

  /** Mover a otro horario, profesional o servicio. */
  private async move(
    booking: BookingWithRelations,
    input: UpdateBookingInput,
    user: AuthUser,
  ) {
    if (booking.status !== BookingStatus.CONFIRMED) {
      throw new ConflictException("Solo se pueden mover citas confirmadas.");
    }
    const professionalId = input.professionalId ?? booking.professionalId;
    assertCanManage(user, professionalId);
    if (professionalId !== booking.professionalId) {
      await this.assertActiveProfessional(professionalId);
    }

    const service = input.serviceId
      ? await this.prisma.service.findFirst({
          where: { id: input.serviceId, active: true },
        })
      : null;
    if (input.serviceId && !service) {
      throw new NotFoundException("No encontramos ese servicio.");
    }
    const durationMinutes =
      service?.durationMinutes ?? booking.service.durationMinutes;
    const start = input.start ?? booking.startsAt;
    const date = this.assertValidStart(start);

    try {
      const updated = await this.prisma.$transaction(async (tx) => {
        await this.lockAndCheck(tx, {
          professionalId,
          date,
          start,
          durationMinutes,
          excludeBookingId: booking.id,
          minNoticeMinutes: 0,
        });
        return tx.booking.update({
          where: { id: booking.id },
          data: {
            professionalId,
            startsAt: start,
            endsAt: this.endOf(start, durationMinutes),
            ...(service && {
              serviceId: service.id,
              priceCents: service.priceCents,
            }),
          },
          include: bookingInclude,
        });
      });
      const changedWhenOrWho =
        updated.startsAt.getTime() !== booking.startsAt.getTime() ||
        updated.professionalId !== booking.professionalId;
      if (changedWhenOrWho) this.notify("rescheduled", updated);
      return toAdminBooking(updated);
    } catch (error) {
      if (error instanceof SlotUnavailableError || isOverlapViolation(error)) {
        throw new ConflictException(
          "Ese horario no está libre para ese profesional.",
        );
      }
      throw error;
    }
  }

  // ---------- Cancelar con el enlace del correo ----------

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
    const { count } = await this.prisma.booking.updateMany({
      where: { id: booking.id, status: BookingStatus.CONFIRMED },
      data: { status: BookingStatus.CANCELLED, cancelledAt: now },
    });
    const updated = await this.findByToken(token);
    if (count > 0) this.notify("cancelled", updated);
    return toPublicBooking(updated);
  }

  private notify(kind: BookingEmailKind, booking: BookingWithRelations) {
    this.mail.sendInBackground(bookingEmail(kind, booking, this.webUrl));
  }
}
