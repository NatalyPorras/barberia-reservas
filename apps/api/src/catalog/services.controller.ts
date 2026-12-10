import {
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import type { z } from "zod";
import {
  type AuthUser,
  CurrentUser,
  Public,
  Roles,
} from "../auth/auth.decorators.js";
import { Role } from "../generated/prisma/client.js";
import { PrismaService } from "../prisma/prisma.service.js";
import {
  idParam,
  listQuery,
  serviceSchema,
  serviceUpdateSchema,
} from "./catalog.schemas.js";

const select = {
  id: true,
  name: true,
  description: true,
  durationMinutes: true,
  priceCents: true,
  active: true,
} as const;

@Controller("services")
export class ServicesController {
  constructor(private readonly prisma: PrismaService) {}

  /** Público: los activos. El panel puede pedir también los inactivos. */
  @Public()
  @Get()
  list(
    @Query({ schema: listQuery }) query: z.output<typeof listQuery>,
    @CurrentUser() user?: AuthUser,
  ) {
    const all = query.includeInactive && user?.role === Role.ADMIN;
    return this.prisma.service.findMany({
      where: all ? {} : { active: true },
      orderBy: { createdAt: "asc" },
      select,
    });
  }

  @Roles(Role.ADMIN)
  @Post()
  create(
    @Body({ schema: serviceSchema }) body: z.output<typeof serviceSchema>,
  ) {
    return this.prisma.service.create({ data: body, select });
  }

  @Roles(Role.ADMIN)
  @Patch(":id")
  async update(
    @Param("id", { schema: idParam }) id: string,
    @Body({ schema: serviceUpdateSchema })
    body: z.output<typeof serviceUpdateSchema>,
  ) {
    await this.findOrFail(id);
    return this.prisma.service.update({ where: { id }, data: body, select });
  }

  /** Si ya tiene citas, se desactiva para no perder el historial. */
  @Roles(Role.ADMIN)
  @Delete(":id")
  async remove(@Param("id", { schema: idParam }) id: string) {
    await this.findOrFail(id);
    const used = await this.prisma.booking.count({ where: { serviceId: id } });
    if (used > 0) {
      await this.prisma.service.update({
        where: { id },
        data: { active: false },
      });
      return { result: "deactivated" as const };
    }
    await this.prisma.service.delete({ where: { id } });
    return { result: "deleted" as const };
  }

  private async findOrFail(id: string) {
    const service = await this.prisma.service.findUnique({ where: { id } });
    if (!service) throw new NotFoundException("No encontramos ese servicio.");
    return service;
  }
}
