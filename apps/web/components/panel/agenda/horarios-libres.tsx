"use client";

import { cn } from "cn";
import { useEffect, useState } from "react";
import { type Disponibilidad, type Horario, pedir } from "@/lib/api";

/**
 * Los horarios libres de un día para un servicio y profesional, como botones.
 * Los pide directo a la API pública de disponibilidad.
 */
export function HorariosLibres({
  serviceId,
  professionalId,
  fecha,
  elegido,
  onElegir,
  recarga = 0,
}: {
  serviceId: string;
  professionalId: string;
  fecha: string;
  elegido: string | null;
  onElegir: (horario: Horario) => void;
  /** Cambiarlo vuelve a pedir los horarios (por ejemplo, tras un choque). */
  recarga?: number;
}) {
  const clave = `${serviceId}|${professionalId}|${fecha}|${recarga}`;
  const [estado, setEstado] = useState<{
    clave: string;
    horarios?: Horario[];
    error?: boolean;
  }>({ clave });

  useEffect(() => {
    let vigente = true;
    const params = new URLSearchParams({
      serviceId,
      professionalId,
      date: fecha,
    });
    pedir<Disponibilidad>(`/availability?${params}`).then(
      (datos) => vigente && setEstado({ clave, horarios: datos.slots }),
      () => vigente && setEstado({ clave, error: true }),
    );
    return () => {
      vigente = false;
    };
  }, [clave, serviceId, professionalId, fecha]);

  const actual = estado.clave === clave ? estado : { clave };

  if (actual.error) {
    return (
      <p className="text-sm text-destructive">
        No pudimos cargar los horarios. Revisa la conexión.
      </p>
    );
  }
  if (!actual.horarios) {
    return (
      <div className="grid grid-cols-4 gap-2" aria-label="Cargando horarios">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="h-10 animate-pulse rounded-lg bg-muted" />
        ))}
      </div>
    );
  }
  if (actual.horarios.length === 0) {
    return (
      <p className="rounded-lg border bg-muted/50 p-3 text-sm text-muted-foreground">
        No hay horarios libres ese día. Prueba con otra fecha u otro
        profesional.
      </p>
    );
  }
  return (
    <ul className="grid grid-cols-4 gap-2">
      {actual.horarios.map((h) => (
        <li key={h.start}>
          <button
            type="button"
            onClick={() => onElegir(h)}
            aria-pressed={h.start === elegido}
            className={cn(
              "h-10 w-full rounded-lg border bg-card text-sm font-semibold tabular-nums outline-none hover:border-primary focus-visible:ring-3 focus-visible:ring-ring/50",
              h.start === elegido &&
                "border-primary bg-primary text-primary-foreground",
            )}
          >
            {h.time}
          </button>
        </li>
      ))}
    </ul>
  );
}
