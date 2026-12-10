import { Controller, Get, Injectable, Query } from "@nestjs/common";
import { z } from "zod";
import { type AuthUser, CurrentUser } from "../auth/auth.decorators.js";
import { scopeProfessional } from "../auth/permissions.js";
import { AvailabilityService } from "../availability/availability.service.js";
import {
  addDays,
  formatMinute,
  isValidDate,
  startOfWeek,
  todayInZone,
  utcToZoned,
} from "../common/business-time.js";
import { BookingStatus } from "../generated/prisma/client.js";
import { PrismaService } from "../prisma/prisma.service.js";

const summaryQuery = z.object({
  date: z
    .string()
    .refine(isValidDate, "La fecha debe tener el formato AAAA-MM-DD.")
    .optional(),
});

/** Citas que cuentan para la agenda y los ingresos. */
const ACTIVE = [
  BookingStatus.CONFIRMED,
  BookingStatus.DONE,
  BookingStatus.NO_SHOW,
];

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly availability: AvailabilityService,
  ) {}

  /**
   * Resumen de un día y su semana (lunes a domingo, hora de Lima).
   * Un barbero ve solo lo suyo.
   */
  async summary(user: AuthUser, date = todayInZone(), now = new Date()) {
    const professionalId = scopeProfessional(user);
    const mine = professionalId ? { professionalId } : {};
    const day = this.availability.dayBounds(date);
    const weekFrom = startOfWeek(date);
    const weekTo = addDays(weekFrom, 6);
    const week = {
      start: this.availability.dayBounds(weekFrom).start,
      end: this.availability.dayBounds(weekTo).end,
    };

    const [todayByStatus, nextBookings, weekBookings, services, team] =
      await Promise.all([
        this.prisma.booking.groupBy({
          by: ["status"],
          where: { ...mine, startsAt: { gte: day.start, lt: day.end } },
          _count: { _all: true },
        }),
        this.prisma.booking.findMany({
          where: {
            ...mine,
            status: BookingStatus.CONFIRMED,
            startsAt: { gte: now, lt: day.end },
          },
          orderBy: { startsAt: "asc" },
          take: 5,
          select: {
            id: true,
            startsAt: true,
            clientName: true,
            service: { select: { name: true } },
            professional: { select: { name: true } },
          },
        }),
        this.prisma.booking.findMany({
          where: {
            ...mine,
            status: { in: ACTIVE },
            startsAt: { gte: week.start, lt: week.end },
          },
          select: {
            status: true,
            priceCents: true,
            serviceId: true,
            professionalId: true,
          },
        }),
        this.prisma.service.findMany({ select: { id: true, name: true } }),
        this.prisma.professional.findMany({
          where: professionalId ? { id: professionalId } : { active: true },
          select: { id: true, name: true },
          orderBy: { createdAt: "asc" },
        }),
      ]);

    const count = (status: BookingStatus) =>
      todayByStatus.find((g) => g.status === status)?._count._all ?? 0;

    // Ingreso estimado: lo atendido más lo que sigue confirmado.
    // Los no-show no suman.
    const billable = weekBookings.filter(
      (b) => b.status !== BookingStatus.NO_SHOW,
    );
    const sum = (list: { priceCents: number }[]) =>
      list.reduce((total, b) => total + b.priceCents, 0);

    const perService = new Map<string, number>();
    for (const b of weekBookings) {
      perService.set(b.serviceId, (perService.get(b.serviceId) ?? 0) + 1);
    }
    const [topId, topCount] = [...perService.entries()].sort(
      (a, b) => b[1] - a[1],
    )[0] ?? [null, 0];

    return {
      date,
      today: {
        bookings:
          count(BookingStatus.CONFIRMED) +
          count(BookingStatus.DONE) +
          count(BookingStatus.NO_SHOW),
        confirmed: count(BookingStatus.CONFIRMED),
        done: count(BookingStatus.DONE),
        noShow: count(BookingStatus.NO_SHOW),
        cancelled: count(BookingStatus.CANCELLED),
        next: nextBookings.map((b) => ({
          id: b.id,
          time: formatMinute(utcToZoned(b.startsAt).minuteOfDay),
          clientName: b.clientName,
          service: b.service.name,
          professional: b.professional.name,
        })),
      },
      week: {
        from: weekFrom,
        to: weekTo,
        bookings: weekBookings.length,
        estimatedIncomeCents: sum(billable),
        earnedIncomeCents: sum(
          weekBookings.filter((b) => b.status === BookingStatus.DONE),
        ),
        noShows: weekBookings.length - billable.length,
      },
      topService: topId
        ? {
            id: topId,
            name: services.find((s) => s.id === topId)?.name ?? "",
            bookings: topCount,
          }
        : null,
      byProfessional: team.map((p) => {
        const theirs = billable.filter((b) => b.professionalId === p.id);
        return {
          id: p.id,
          name: p.name,
          bookings: weekBookings.filter((b) => b.professionalId === p.id)
            .length,
          estimatedIncomeCents: sum(theirs),
        };
      }),
    };
  }
}

@Controller("dashboard")
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  /** GET /dashboard/summary?date=AAAA-MM-DD (por defecto, hoy). */
  @Get("summary")
  summary(
    @Query({ schema: summaryQuery }) query: z.output<typeof summaryQuery>,
    @CurrentUser() user: AuthUser,
  ) {
    return this.dashboard.summary(user, query.date);
  }
}
