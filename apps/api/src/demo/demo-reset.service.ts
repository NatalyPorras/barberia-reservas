import { Injectable, Logger, OnApplicationBootstrap } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Cron } from "@nestjs/schedule";
import { BUSINESS_TIME_ZONE } from "../common/business-time.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { loadDemoData } from "./demo-data.js";

/**
 * En la demo publicada (DEMO_RESET=true) los datos vuelven a los de ejemplo
 * cada madrugada: las citas siempre caen en la semana actual y se borra lo
 * que hayan cambiado las visitas. Si la base está vacía al arrancar (primer
 * despliegue), los carga de una vez.
 */
@Injectable()
export class DemoResetService implements OnApplicationBootstrap {
  private readonly logger = new Logger(DemoResetService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  private get enabled() {
    return this.config.get<string>("DEMO_RESET") === "true";
  }

  async onApplicationBootstrap() {
    if (this.enabled && (await this.prisma.user.count()) === 0) {
      await this.reset("base vacía al arrancar");
    }
  }

  // 4:00 a. m. en Lima, cuando nadie reserva.
  @Cron("0 4 * * *", { name: "demo-reset", timeZone: BUSINESS_TIME_ZONE })
  async nightly() {
    if (this.enabled) await this.reset("reinicio diario");
  }

  async reset(reason: string) {
    const password = this.config.get<string>("SEED_PASSWORD", "filo-demo-2026");
    const summary = await this.prisma.$transaction(
      (tx) => loadDemoData(tx, password),
      { timeout: 60_000 },
    );
    this.logger.log(
      `Datos de la demo cargados (${reason}): semana del ${summary.week}, ${summary.bookings} citas.`,
    );
  }
}
