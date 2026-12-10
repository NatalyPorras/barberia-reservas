import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { type AuthUser, CurrentUser, Public } from "../auth/auth.decorators.js";
import { idParam } from "../catalog/catalog.schemas.js";
import {
  cancelTokenSchema,
  createBookingSchema,
  type CreateBookingInput,
  listBookingsSchema,
  type ListBookingsQuery,
  updateBookingSchema,
  type UpdateBookingInput,
} from "./bookings.schemas.js";
import { BookingsService, toPublicBooking } from "./bookings.service.js";

@Controller("bookings")
export class BookingsController {
  constructor(private readonly bookings: BookingsService) {}

  /** Público. Con sesión del panel, reserva sin anticipación mínima. */
  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post()
  create(
    @Body({ schema: createBookingSchema }) body: CreateBookingInput,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.bookings.create(body, user);
  }

  /** Panel: agenda entre dos días. */
  @Get()
  list(
    @Query({ schema: listBookingsSchema }) query: ListBookingsQuery,
    @CurrentUser() user: AuthUser,
  ) {
    return this.bookings.list(query, user);
  }

  /** Panel: cambiar estado o mover la cita. */
  @Patch(":id")
  update(
    @Param("id", { schema: idParam }) id: string,
    @Body({ schema: updateBookingSchema }) body: UpdateBookingInput,
    @CurrentUser() user: AuthUser,
  ) {
    return this.bookings.update(id, body, user);
  }

  /** Datos de la cita para la página de cancelar. */
  @Public()
  @Get("cancel/:token")
  async find(@Param("token", { schema: cancelTokenSchema }) token: string) {
    return toPublicBooking(await this.bookings.findByToken(token));
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post("cancel/:token")
  @HttpCode(200)
  cancel(@Param("token", { schema: cancelTokenSchema }) token: string) {
    return this.bookings.cancelByToken(token);
  }
}
