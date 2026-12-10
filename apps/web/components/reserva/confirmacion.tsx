"use client";

import { CalendarPlus, CircleCheck } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import type { CitaPublica } from "@/lib/api";
import {
  duracion,
  enlaceGoogleCalendar,
  fechaEnPalabras,
  precio,
} from "@/lib/formato";
import { NEGOCIO } from "@/lib/negocio";

export function Confirmacion({
  cita,
  correo,
}: {
  cita: CitaPublica;
  correo: string;
}) {
  const titulo = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    titulo.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  }, []);

  const nombre = cita.clientName.split(" ")[0];
  const calendario = enlaceGoogleCalendar({
    titulo: `${cita.service.name} en ${NEGOCIO.nombre}`,
    inicio: cita.startsAt,
    fin: cita.endsAt,
    detalle: `Con ${cita.professional.name}. Para cancelar, usa el enlace del correo de confirmación.`,
    lugar: NEGOCIO.direccion,
  });

  return (
    <div className="text-center sm:pt-6">
      <CircleCheck
        aria-hidden="true"
        className="mx-auto size-14 text-exito"
        strokeWidth={1.5}
      />
      <h1
        ref={titulo}
        tabIndex={-1}
        className="mt-4 text-3xl font-semibold outline-none sm:text-4xl"
      >
        ¡Listo, {nombre}! Te esperamos.
      </h1>
      <p className="mt-3 text-muted-foreground">
        Te enviamos la confirmación a{" "}
        <span className="font-medium text-foreground">{correo}</span>, con un
        enlace para cancelar si lo necesitas.
      </p>

      <dl className="mt-8 divide-y rounded-xl border bg-card text-left">
        {[
          ["Servicio", cita.service.name],
          ["Con", cita.professional.name],
          [
            "Cuándo",
            `${fechaEnPalabras(cita.date)}, ${cita.time} a ${cita.endTime}`,
          ],
          ["Dónde", NEGOCIO.direccion],
          [
            "Precio",
            `${precio(cita.service.priceCents)} · ${duracion(cita.service.durationMinutes)}`,
          ],
        ].map(([etiqueta, valor]) => (
          <div key={etiqueta} className="flex gap-3 px-4 py-3">
            <dt className="w-20 shrink-0 text-sm text-muted-foreground">
              {etiqueta}
            </dt>
            <dd className="font-medium first-letter:uppercase">{valor}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <Button asChild size="lg">
          <a href={calendario} target="_blank" rel="noreferrer">
            <CalendarPlus aria-hidden="true" />
            Agregar a mi calendario
          </a>
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link href="/">Volver al inicio</Link>
        </Button>
      </div>
      {cita.cancelToken && (
        <p className="mt-6 text-sm text-muted-foreground">
          ¿Cambio de planes?{" "}
          <Link
            href={`/cancelar/${cita.cancelToken}`}
            className="font-semibold text-primary underline-offset-4 hover:underline"
          >
            Cancelar esta cita
          </Link>
        </p>
      )}
    </div>
  );
}
