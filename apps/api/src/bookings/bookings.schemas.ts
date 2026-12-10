import { z } from "zod";

export const createBookingSchema = z.object({
  serviceId: z.uuid({ error: "Elige un servicio." }),
  // null o ausente = cualquier profesional.
  professionalId: z.uuid({ error: "Elige un profesional." }).nullish(),
  start: z.iso
    .datetime({ offset: true, error: "Elige un horario." })
    .transform((value) => new Date(value)),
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
