import { Controller, Get, Query } from "@nestjs/common";
import { z } from "zod";
import { Public } from "../auth/auth.decorators.js";
import { isValidDate } from "../common/business-time.js";
import { AvailabilityService } from "./availability.service.js";

const date = (error: string) =>
  z
    .string({ error })
    .refine(isValidDate, "La fecha debe tener el formato AAAA-MM-DD.");

const common = {
  serviceId: z.uuid({ error: "Elige un servicio." }),
  // "any" o vacío = cualquier profesional.
  professionalId: z
    .union([z.literal("any"), z.uuid({ error: "Elige un profesional." })])
    .optional()
    .transform((value) => (value === "any" ? undefined : value)),
};

const availabilityQuery = z.object({ ...common, date: date("Elige un día.") });

/** Hasta dos semanas por consulta. */
export const MAX_RANGE_DAYS = 14;

const rangeQuery = z.object({
  ...common,
  from: date("Indica desde qué día."),
  days: z.coerce
    .number({ error: "Indica cuántos días." })
    .int("Indica cuántos días.")
    .min(1, "Pide al menos un día.")
    .max(MAX_RANGE_DAYS, `Se pueden pedir hasta ${MAX_RANGE_DAYS} días.`)
    .default(MAX_RANGE_DAYS),
});

@Public()
@Controller("availability")
export class AvailabilityController {
  constructor(private readonly availability: AvailabilityService) {}

  /** GET /availability?serviceId=&professionalId=&date=AAAA-MM-DD */
  @Get()
  get(
    @Query({ schema: availabilityQuery })
    query: z.output<typeof availabilityQuery>,
  ) {
    return this.availability.getAvailability(query);
  }

  /** GET /availability/days?serviceId=&professionalId=&from=AAAA-MM-DD&days=14 */
  @Get("days")
  days(@Query({ schema: rangeQuery }) query: z.output<typeof rangeQuery>) {
    return this.availability.getAvailabilityRange(query);
  }
}
