import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from "@nestjs/common";
import type { z } from "zod";
import {
  type AuthUser,
  CurrentUser,
  Public,
  Roles,
} from "../auth/auth.decorators.js";
import { assertCanManage } from "../auth/permissions.js";
import { formatMinute, utcToZoned } from "../common/business-time.js";
import { BookingStatus, Role } from "../generated/prisma/client.js";
import { PrismaService } from "../prisma/prisma.service.js";
import {
  idParam,
  listQuery,
  professionalSchema,
  professionalUpdateSchema,
  timeOffSchema,
  workingHoursSchema,
} from "./catalog.schemas.js";

const publicSelect = {
  id: true,
  name: true,
  photoUrl: true,
  bio: true,
} as const;
const adminSelect = { ...publicSelect, active: true, userId: true } as const;

@Controller()
export class ProfessionalsController {
  constructor(private readonly prisma: PrismaService) {}

  /** Público: los activos. El panel puede pedir también los inactivos. */
  @Public()
  @Get("professionals")
  list(
    @Query({ schema: listQuery }) query: z.output<typeof listQuery>,
    @CurrentUser() user?: AuthUser,
  ) {
    const staff = Boolean(user);
    return this.prisma.professional.findMany({
      where: query.includeInactive && staff ? {} : { active: true },
      orderBy: { createdAt: "asc" },
      select: staff ? adminSelect : publicSelect,
    });
  }

  /** Ficha completa: horario semanal y próximos días libres. */
  @Get("professionals/:id")
  async detail(@Param("id", { schema: idParam }) id: string) {
    const professional = await this.prisma.professional.findUnique({
      where: { id },
      select: {
        ...adminSelect,
        user: { select: { id: true, name: true, email: true } },
        workingHours: {
          select: {
            id: true,
            dayOfWeek: true,
            startMinute: true,
            endMinute: true,
          },
          orderBy: [{ dayOfWeek: "asc" }, { startMinute: "asc" }],
        },
        timeOff: {
          where: { endsAt: { gte: new Date() } },
          select: { id: true, startsAt: true, endsAt: true, reason: true },
          orderBy: { startsAt: "asc" },
        },
      },
    });
    if (!professional) {
      throw new NotFoundException("No encontramos a ese profesional.");
    }
    return professional;
  }

  @Roles(Role.ADMIN)
  @Post("professionals")
  async create(
    @Body({ schema: professionalSchema })
    body: z.output<typeof professionalSchema>,
  ) {
    await this.assertStaffUser(body.userId);
    return this.uniqueUser(() =>
      this.prisma.professional.create({ data: body, select: adminSelect }),
    );
  }

  @Roles(Role.ADMIN)
  @Patch("professionals/:id")
  async update(
    @Param("id", { schema: idParam }) id: string,
    @Body({ schema: professionalUpdateSchema })
    body: z.output<typeof professionalUpdateSchema>,
  ) {
    await this.findOrFail(id);
    await this.assertStaffUser(body.userId);
    return this.uniqueUser(() =>
      this.prisma.professional.update({
        where: { id },
        data: body,
        select: adminSelect,
      }),
    );
  }

  /** Si ya tiene citas, se desactiva para no perder el historial. */
  @Roles(Role.ADMIN)
  @Delete("professionals/:id")
  async remove(@Param("id", { schema: idParam }) id: string) {
    await this.findOrFail(id);
    const used = await this.prisma.booking.count({
      where: { professionalId: id },
    });
    if (used > 0) {
      await this.prisma.professional.update({
        where: { id },
        data: { active: false },
      });
      return { result: "deactivated" as const };
    }
    await this.prisma.professional.delete({ where: { id } });
    return { result: "deleted" as const };
  }

  /** Reemplaza el horario semanal completo. */
  @Roles(Role.ADMIN)
  @Put("professionals/:id/working-hours")
  async setWorkingHours(
    @Param("id", { schema: idParam }) id: string,
    @Body({ schema: workingHoursSchema })
    body: z.output<typeof workingHoursSchema>,
  ) {
    await this.findOrFail(id);
    await this.prisma.$transaction([
      this.prisma.workingHours.deleteMany({ where: { professionalId: id } }),
      this.prisma.workingHours.createMany({
        data: body.ranges.map((range) => ({ ...range, professionalId: id })),
      }),
    ]);
    return this.prisma.workingHours.findMany({
      where: { professionalId: id },
      select: { id: true, dayOfWeek: true, startMinute: true, endMinute: true },
      orderBy: [{ dayOfWeek: "asc" }, { startMinute: "asc" }],
    });
  }

  /**
   * Un día libre o permiso. Cada barbero puede cargar los suyos.
   * Avisa qué citas confirmadas caen dentro, para reprogramarlas.
   */
  @Post("professionals/:id/time-off")
  async addTimeOff(
    @Param("id", { schema: idParam }) id: string,
    @Body({ schema: timeOffSchema }) body: z.output<typeof timeOffSchema>,
    @CurrentUser() user: AuthUser,
  ) {
    assertCanManage(user, id);
    await this.findOrFail(id);
    const timeOff = await this.prisma.timeOff.create({
      data: { ...body, professionalId: id },
      select: { id: true, startsAt: true, endsAt: true, reason: true },
    });
    const conflicts = await this.prisma.booking.findMany({
      where: {
        professionalId: id,
        status: BookingStatus.CONFIRMED,
        startsAt: { lt: body.endsAt },
        endsAt: { gt: body.startsAt },
      },
      select: { id: true, startsAt: true, clientName: true },
      orderBy: { startsAt: "asc" },
    });
    return {
      timeOff,
      conflictingBookings: conflicts.map((b) => {
        const { date, minuteOfDay } = utcToZoned(b.startsAt);
        return {
          id: b.id,
          clientName: b.clientName,
          date,
          time: formatMinute(minuteOfDay),
        };
      }),
    };
  }

  @Delete("time-off/:id")
  async removeTimeOff(
    @Param("id", { schema: idParam }) id: string,
    @CurrentUser() user: AuthUser,
  ) {
    const timeOff = await this.prisma.timeOff.findUnique({ where: { id } });
    if (!timeOff) throw new NotFoundException("No encontramos ese día libre.");
    assertCanManage(user, timeOff.professionalId);
    await this.prisma.timeOff.delete({ where: { id } });
    return { result: "deleted" as const };
  }

  private async findOrFail(id: string) {
    const professional = await this.prisma.professional.findUnique({
      where: { id },
    });
    if (!professional) {
      throw new NotFoundException("No encontramos a ese profesional.");
    }
    return professional;
  }

  private async assertStaffUser(userId: string | null | undefined) {
    if (!userId) return;
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new BadRequestException("Ese usuario no existe.");
  }

  /** userId es único: un usuario maneja una sola agenda. */
  private async uniqueUser<T>(run: () => Promise<T>) {
    try {
      return await run();
    } catch (error) {
      if ((error as { code?: string }).code === "P2002") {
        throw new ConflictException(
          "Ese usuario ya está vinculado a otro profesional.",
        );
      }
      throw error;
    }
  }
}
