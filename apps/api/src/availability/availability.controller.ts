import { Controller, Get, Query } from "@nestjs/common";
import { z } from "zod";
import { Public } from "../auth/auth.decorators.js";
import { isValidDate } from "../common/business-time.js";
import { AvailabilityService } from "./availability.service.js";

const availabilityQuery = z.object({
  serviceId: z.uuid({ error: "Elige un servicio." }),
  // "any" o vacío = cualquier profesional.
  professionalId: z
    .union([z.literal("any"), z.uuid({ error: "Elige un profesional." })])
    .optional()
    .transform((value) => (value === "any" ? undefined : value)),
  date: z
    .string({ error: "Elige un día." })
    .refine(isValidDate, "La fecha debe tener el formato AAAA-MM-DD."),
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
}
