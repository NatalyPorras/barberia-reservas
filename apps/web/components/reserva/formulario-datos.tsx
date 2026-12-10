"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircle } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { type CitaPublica, ErrorApi, pedir } from "@/lib/api";
import { duracion, fechaEnPalabras, precio } from "@/lib/formato";
import type { Eleccion } from "./flujo-reserva";

// Las mismas reglas que valida la API, con los mismos mensajes.
const esquema = z.object({
  nombre: z
    .string()
    .trim()
    .min(2, "Escribe tu nombre.")
    .max(80, "El nombre puede tener hasta 80 caracteres."),
  telefono: z
    .string()
    .trim()
    .regex(
      /^\+?\d[\d\s-]{5,18}\d$/,
      "Escribe un teléfono válido, por ejemplo 987 654 321.",
    ),
  correo: z
    .string()
    .trim()
    .pipe(z.email("Escribe un correo válido, por ejemplo nombre@correo.com.")),
  recordar: z.boolean(),
});
type Datos = z.infer<typeof esquema>;

/** Los datos se pueden guardar en este navegador para la próxima reserva. */
const CLAVE = "filo:cliente";

export function FormularioDatos({
  eleccion,
  onCambiar,
  onReservada,
  onHorarioOcupado,
}: {
  eleccion: Eleccion;
  onCambiar: (paso: number) => void;
  onReservada: (cita: CitaPublica, correo: string) => void;
  onHorarioOcupado: (mensaje: string) => void;
}) {
  const id = useId();
  const [error, setError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<Datos>({
    resolver: zodResolver(esquema),
    defaultValues: { nombre: "", telefono: "", correo: "", recordar: true },
  });

  useEffect(() => {
    try {
      const guardado = localStorage.getItem(CLAVE);
      if (guardado) reset({ ...JSON.parse(guardado), recordar: true });
    } catch {
      // Sin acceso al almacenamiento: se llena a mano.
    }
  }, [reset]);

  const enviar = async ({ recordar, ...datos }: Datos) => {
    setError(null);
    try {
      const cita = await pedir<CitaPublica>("/bookings", {
        method: "POST",
        body: JSON.stringify({
          serviceId: eleccion.servicio.id,
          professionalId: eleccion.profesional?.id ?? null,
          start: eleccion.horario.start,
          clientName: datos.nombre,
          clientPhone: datos.telefono,
          clientEmail: datos.correo,
        }),
      });
      try {
        if (recordar) localStorage.setItem(CLAVE, JSON.stringify(datos));
        else localStorage.removeItem(CLAVE);
      } catch {
        // No pasa nada si no se puede guardar.
      }
      onReservada(cita, datos.correo.trim().toLowerCase());
    } catch (e) {
      if (e instanceof ErrorApi && e.status === 409) {
        onHorarioOcupado(
          `${e.message} Te mostramos los horarios que siguen libres.`,
        );
        return;
      }
      setError(
        e instanceof ErrorApi
          ? e.message
          : "Algo salió mal. Inténtalo de nuevo en un momento.",
      );
    }
  };

  const { servicio, profesional, fecha, horario } = eleccion;
  const filas = [
    { etiqueta: "Servicio", valor: servicio.name, paso: 0 },
    {
      etiqueta: "Con",
      valor: profesional?.name ?? "Cualquiera disponible",
      paso: 1,
    },
    {
      etiqueta: "Cuándo",
      valor: `${fechaEnPalabras(fecha)}, ${horario.time}`,
      paso: 2,
    },
  ];

  return (
    <div className="grid gap-8">
      <section
        aria-label="Resumen de tu cita"
        className="rounded-xl border bg-card"
      >
        <dl className="divide-y">
          {filas.map((fila) => (
            <div
              key={fila.etiqueta}
              className="flex items-center gap-3 px-4 py-2"
            >
              <dt className="w-20 shrink-0 text-sm text-muted-foreground">
                {fila.etiqueta}
              </dt>
              <dd className="min-w-0 flex-1 font-medium first-letter:uppercase">
                {fila.valor}
              </dd>
              <button
                type="button"
                onClick={() => onCambiar(fila.paso)}
                className="min-h-11 shrink-0 rounded-lg px-2 text-sm font-semibold text-primary hover:bg-muted"
              >
                Cambiar
                <span className="sr-only"> {fila.etiqueta.toLowerCase()}</span>
              </button>
            </div>
          ))}
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <dt className="text-sm text-muted-foreground">
              Total · {duracion(servicio.durationMinutes)}
            </dt>
            <dd className="text-lg font-semibold tabular-nums">
              {precio(servicio.priceCents)}
            </dd>
          </div>
        </dl>
      </section>

      <form onSubmit={handleSubmit(enviar)} noValidate className="grid gap-5">
        <Campo
          id={`${id}-nombre`}
          etiqueta="Nombre y apellido"
          error={errors.nombre?.message}
        >
          <Input
            id={`${id}-nombre`}
            autoComplete="name"
            aria-invalid={Boolean(errors.nombre)}
            aria-describedby={errors.nombre ? `${id}-nombre-error` : undefined}
            {...register("nombre")}
          />
        </Campo>
        <Campo
          id={`${id}-telefono`}
          etiqueta="Celular"
          ayuda="Solo para avisarte si hay algún cambio."
          error={errors.telefono?.message}
        >
          <Input
            id={`${id}-telefono`}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="Ej.: 987 654 321"
            aria-invalid={Boolean(errors.telefono)}
            aria-describedby={`${id}-telefono-ayuda${errors.telefono ? ` ${id}-telefono-error` : ""}`}
            {...register("telefono")}
          />
        </Campo>
        <Campo
          id={`${id}-correo`}
          etiqueta="Correo"
          ayuda="Te llega la confirmación con un enlace para cancelar."
          error={errors.correo?.message}
        >
          <Input
            id={`${id}-correo`}
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            aria-invalid={Boolean(errors.correo)}
            aria-describedby={`${id}-correo-ayuda${errors.correo ? ` ${id}-correo-error` : ""}`}
            {...register("correo")}
          />
        </Campo>
        <label className="flex min-h-11 items-center gap-3 text-sm">
          <input
            type="checkbox"
            className="size-5 accent-primary"
            {...register("recordar")}
          />
          Recordar mis datos en este dispositivo
        </label>

        {error && (
          <p
            role="alert"
            className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive"
          >
            {error}
          </p>
        )}

        <Button
          type="submit"
          size="lg"
          disabled={isSubmitting}
          className="w-full"
        >
          {isSubmitting ? (
            <>
              <LoaderCircle aria-hidden="true" className="animate-spin" />
              Reservando…
            </>
          ) : (
            "Confirmar reserva"
          )}
        </Button>
        <p className="text-center text-sm text-muted-foreground">
          Pagas en el local. Si no puedes venir, cancela desde el correo.
        </p>
      </form>
    </div>
  );
}

function Campo({
  id,
  etiqueta,
  ayuda,
  error,
  children,
}: {
  id: string;
  etiqueta: string;
  ayuda?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{etiqueta}</Label>
      {children}
      {ayuda && (
        <p id={`${id}-ayuda`} className="text-sm text-muted-foreground">
          {ayuda}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-sm font-medium text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
