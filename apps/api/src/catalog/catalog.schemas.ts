import { z } from "zod";

export const idParam = z.uuid({ error: "El identificador no es válido." });

/** ?includeInactive=true: el panel también ve lo desactivado. */
export const listQuery = z.object({
  includeInactive: z
    .enum(["true", "false"])
    .optional()
    .transform((value) => value === "true"),
});

const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} puede tener hasta ${max} caracteres.`)
    .nullish()
    .transform((value) => value || null);

export const serviceSchema = z.object({
  name: z
    .string({ error: "Escribe el nombre del servicio." })
    .trim()
    .min(2, "Escribe el nombre del servicio.")
    .max(60, "El nombre puede tener hasta 60 caracteres."),
  description: optionalText(200, "La descripción"),
  durationMinutes: z
    .int({ error: "La duración debe ser un número de minutos." })
    .min(15, "La duración mínima es de 15 minutos.")
    .max(240, "La duración máxima es de 4 horas.")
    .refine((m) => m % 15 === 0, "La duración debe ir de 15 en 15 minutos."),
  priceCents: z
    .int({ error: "El precio debe estar en céntimos." })
    .min(0, "El precio no puede ser negativo.")
    .max(100_000, "El precio máximo es S/ 1000."),
  active: z.boolean().optional(),
});
export const serviceUpdateSchema = serviceSchema.partial();

export const professionalSchema = z.object({
  name: z
    .string({ error: "Escribe el nombre." })
    .trim()
    .min(2, "Escribe el nombre.")
    .max(60, "El nombre puede tener hasta 60 caracteres."),
  bio: optionalText(300, "La presentación"),
  photoUrl: z
    .string()
    .trim()
    .regex(
      /^(\/|https:\/\/)\S+$/,
      "La foto debe ser una ruta (/equipo/foto.jpg) o una dirección https.",
    )
    .nullish()
    .transform((value) => value || null),
  active: z.boolean().optional(),
  /** Usuario STAFF que maneja esta agenda. */
  userId: z.uuid({ error: "El usuario no es válido." }).nullish(),
});
export const professionalUpdateSchema = professionalSchema.partial();

const minuteOfDay = z
  .int()
  .min(0)
  .max(24 * 60)
  .refine((m) => m % 15 === 0, "Las horas deben ir de 15 en 15 minutos.");

export const workingHoursSchema = z
  .object({
    ranges: z
      .array(
        z
          .object({
            dayOfWeek: z.int().min(0).max(6),
            startMinute: minuteOfDay,
            endMinute: minuteOfDay,
          })
          .refine(
            (r) => r.endMinute > r.startMinute,
            "Cada tramo debe terminar después de empezar.",
          ),
      )
      .max(28, "Demasiados tramos."),
  })
  .refine(
    ({ ranges }) =>
      ranges.every((a, i) =>
        ranges.every(
          (b, j) =>
            i === j ||
            a.dayOfWeek !== b.dayOfWeek ||
            a.endMinute <= b.startMinute ||
            b.endMinute <= a.startMinute,
        ),
      ),
    "Hay tramos que se superponen el mismo día.",
  );

export const timeOffSchema = z
  .object({
    startsAt: z.iso
      .datetime({ offset: true, error: "Indica cuándo empieza." })
      .transform((value) => new Date(value)),
    endsAt: z.iso
      .datetime({ offset: true, error: "Indica cuándo termina." })
      .transform((value) => new Date(value)),
    reason: optionalText(120, "El motivo"),
  })
  .refine((t) => t.endsAt > t.startsAt, {
    message: "Debe terminar después de empezar.",
    path: ["endsAt"],
  })
  .refine(
    (t) => t.endsAt.getTime() - t.startsAt.getTime() <= 90 * 24 * 3600_000,
    { message: "Un día libre puede durar hasta 90 días.", path: ["endsAt"] },
  );
