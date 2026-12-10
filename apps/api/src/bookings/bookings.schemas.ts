import { z } from "zod";
import { isValidDate } from "../common/business-time.js";
import { BookingStatus } from "../generated/prisma/client.js";

const startSchema = z.iso
  .datetime({ offset: true, error: "Elige un horario." })
  .transform((value) => new Date(value));

export const createBookingSchema = z.object({
  serviceId: z.uuid({ error: "Elige un servicio." }),
  // null o ausente = cualquier profesional.
  professionalId: z.uuid({ error: "Elige un profesional." }).nullish(),
  start: startSchema,
  clientName: z
    .string({ error: "Escribe tu nombre." })
    .trim()
    .min(2, "Escribe tu nombre.")
    .max(80, "El nombre puede tener hasta 80 caracteres."),
  clientPhone: z
    .string({ error: "Escribe tu teléfono." })
    .trim()
    .regex(
      /^\+?\d[\d\s-]{5,18}\d$/,
      "Escribe un teléfono válido, por ejemplo 987 654 321.",
    ),
  clientEmail: z
    .string({ error: "Escribe tu correo." })
    .trim()
    .toLowerCase()
    .max(120, "El correo puede tener hasta 120 caracteres.")
    .pipe(z.email("Escribe un correo válido, por ejemplo nombre@correo.com.")),
});

export type CreateBookingInput = z.output<typeof createBookingSchema>;

export const cancelTokenSchema = z
  .string()
  .regex(/^[\w-]{20,64}$/, "El enlace para cancelar no es válido.");

const dateSchema = (label: string) =>
  z
    .string({ error: `Indica ${label}.` })
    .refine(isValidDate, "La fecha debe tener el formato AAAA-MM-DD.");

/** GET /bookings?from=&to=: días de Lima, ambos incluidos. */
export const listBookingsSchema = z
  .object({
    from: dateSchema("desde qué día"),
    to: dateSchema("hasta qué día"),
    professionalId: z
      .uuid({ error: "El profesional no es válido." })
      .optional(),
    status: z.enum(BookingStatus).optional(),
  })
  .refine((q) => q.to >= q.from, {
    message: "La fecha final debe ser igual o posterior a la inicial.",
    path: ["to"],
  })
  .refine((q) => Date.parse(q.to) - Date.parse(q.from) <= 62 * 24 * 3600_000, {
    message: "Consulta como máximo dos meses a la vez.",
    path: ["to"],
  });

export type ListBookingsQuery = z.output<typeof listBookingsSchema>;

/**
 * PATCH /bookings/:id: cambiar el estado, o mover la cita (otro horario,
 * otro profesional u otro servicio). No las dos cosas a la vez.
 */
export const updateBookingSchema = z
  .object({
    status: z.enum(BookingStatus, { error: "Estado no válido." }).optional(),
    start: startSchema.optional(),
    professionalId: z.uuid({ error: "Elige un profesional." }).optional(),
    serviceId: z.uuid({ error: "Elige un servicio." }).optional(),
  })
  .refine((b) => Object.values(b).some((v) => v !== undefined), {
    message: "No hay nada que cambiar.",
  })
  .refine((b) => !b.status || (!b.start && !b.professionalId && !b.serviceId), {
    message: "Cambia el estado o el horario, no los dos a la vez.",
  });

export type UpdateBookingInput = z.output<typeof updateBookingSchema>;
