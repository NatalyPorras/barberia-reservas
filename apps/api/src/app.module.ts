import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { AvailabilityController } from "./availability/availability.controller.js";
import { AvailabilityService } from "./availability/availability.service.js";
import { BookingsController } from "./bookings/bookings.controller.js";
import { BookingsService } from "./bookings/bookings.service.js";
import {
  ProfessionalsController,
  ServicesController,
} from "./catalog/catalog.controllers.js";
import { HealthController } from "./health/health.controller.js";
import { PrismaModule } from "./prisma/prisma.module.js";

@Module({
  imports: [
    // El .env está en la raíz del monorepo; uno en apps/api tiene prioridad.
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [".env", "../../.env"],
    }),
    PrismaModule,
  ],
  controllers: [
    HealthController,
    ServicesController,
    ProfessionalsController,
    AvailabilityController,
    BookingsController,
  ],
  providers: [AvailabilityService, BookingsService],
})
export class AppModule {}
