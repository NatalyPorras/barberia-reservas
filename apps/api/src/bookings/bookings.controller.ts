import { Body, Controller, Get, HttpCode, Param, Post } from "@nestjs/common";
import {
  cancelTokenSchema,
  createBookingSchema,
  type CreateBookingInput,
} from "./bookings.schemas.js";
import { BookingsService, toPublicBooking } from "./bookings.service.js";

// Rutas públicas. Las del panel (listar y editar citas) llegan en la parte 4.
@Controller("bookings")
export class BookingsController {
  constructor(private readonly bookings: BookingsService) {}

  @Post()
  create(@Body({ schema: createBookingSchema }) body: CreateBookingInput) {
    return this.bookings.create(body);
  }

  /** Datos de la cita para la página de cancelar. */
  @Get("cancel/:token")
  async find(@Param("token", { schema: cancelTokenSchema }) token: string) {
    return toPublicBooking(await this.bookings.findByToken(token));
  }

  @Post("cancel/:token")
  @HttpCode(200)
  cancel(@Param("token", { schema: cancelTokenSchema }) token: string) {
    return this.bookings.cancelByToken(token);
  }
}
