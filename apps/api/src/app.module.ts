import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { APP_GUARD } from "@nestjs/core";
import { JwtModule } from "@nestjs/jwt";
import { ScheduleModule } from "@nestjs/schedule";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import { AuthController, AuthService } from "./auth/auth.controller.js";
import { AuthGuard } from "./auth/auth.guard.js";
import { AvailabilityController } from "./availability/availability.controller.js";
import { AvailabilityService } from "./availability/availability.service.js";
import { BookingsController } from "./bookings/bookings.controller.js";
import { BookingsService } from "./bookings/bookings.service.js";
import { ProfessionalsController } from "./catalog/professionals.controller.js";
import { ServicesController } from "./catalog/services.controller.js";
import {
  DashboardController,
  DashboardService,
} from "./dashboard/dashboard.controller.js";
import { DemoResetService } from "./demo/demo-reset.service.js";
import { HealthController } from "./health/health.controller.js";
import { MailService } from "./mail/mail.service.js";
import { PrismaModule } from "./prisma/prisma.module.js";

@Module({
  imports: [
    // El .env está en la raíz del monorepo; uno en apps/api tiene prioridad.
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [".env", "../../.env"],
    }),
    PrismaModule,
    // Tareas programadas: el reinicio diario de la demo.
    ScheduleModule.forRoot(),
    JwtModule.registerAsync({
      global: true,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>("JWT_SECRET"),
        signOptions: { expiresIn: "12h" },
      }),
    }),
    // 120 peticiones por minuto por IP; login y reservas tienen límites menores.
    // En los tests no se limita, porque hacen muchas peticiones seguidas.
    ThrottlerModule.forRoot({
      throttlers: [{ ttl: 60_000, limit: 120 }],
      skipIf: () => process.env.NODE_ENV === "test",
      errorMessage:
        "Hiciste demasiados intentos. Espera un minuto y vuelve a probar.",
    }),
  ],
  controllers: [
    HealthController,
    AuthController,
    ServicesController,
    ProfessionalsController,
    AvailabilityController,
    BookingsController,
    DashboardController,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: AuthGuard },
    AuthService,
    AvailabilityService,
    BookingsService,
    DashboardService,
    MailService,
    DemoResetService,
  ],
})
export class AppModule {}
