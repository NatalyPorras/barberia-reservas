"use client";

import { cn } from "cn";
import Image from "next/image";
import { useEffect, useState } from "react";
import { ESTADOS } from "@/lib/panel/estados";
import { enLima, hora } from "@/lib/panel/tiempo";
import type { CitaPanel, ProfesionalPanel } from "@/lib/panel/tipos";
import { DetalleCita } from "./detalle-cita";

export interface ColumnaAgenda {
  clave: string;
  titulo: string;
  foto: string | null;
  esHoy: boolean;
  fecha: string;
  profesionalId: string;
  /** Horario de atención de ese día, en minutos. */
  tramos: { desde: number; hasta: number }[];
  libres: { id: string; desde: number; hasta: number; motivo: string | null }[];
  citas: CitaPanel[];
}

/** Alto de una hora en la grilla. */
const HORA_PX = 72;
const px = (minutos: number) => (minutos / 60) * HORA_PX;

export function GrillaAgenda({
  columnas,
  vista,
  citaInicial,
  profesionales,
}: {
  columnas: ColumnaAgenda[];
  vista: "dia" | "semana";
  citaInicial?: string;
  profesionales: ProfesionalPanel[];
}) {
  const [elegida, setElegida] = useState<string | null>(citaInicial ?? null);
  // La hora actual solo se calcula en el navegador, para no desentonar con el servidor.
  const [ahora, setAhora] = useState<{ fecha: string; minuto: number } | null>(
    null,
  );
  useEffect(() => {
    const actualizar = () => setAhora(enLima(new Date().toISOString()));
    actualizar();
    const id = setInterval(actualizar, 60_000);
    return () => clearInterval(id);
  }, []);

  const todas = columnas.flatMap((c) => c.citas);
  const activas = (c: ColumnaAgenda) =>
    c.citas.filter((cita) => cita.status !== "CANCELLED");
  const canceladas = todas.filter((c) => c.status === "CANCELLED");
  const cita = todas.find((c) => c.id === elegida) ?? null;

  // Rango de horas: lo que abarquen los horarios y las citas, en horas enteras.
  const minutos = columnas.flatMap((c) => [
    ...c.tramos.flatMap((t) => [t.desde, t.hasta]),
    ...activas(c).flatMap((cita) => {
      const inicio = minutoDe(cita.time);
      return [inicio, inicio + cita.service.durationMinutes];
    }),
  ]);
  const inicio = Math.floor(Math.min(9 * 60, ...minutos) / 60) * 60;
  const fin = Math.ceil(Math.max(20 * 60, ...minutos) / 60) * 60;
  const horas = Array.from(
    { length: (fin - inicio) / 60 },
    (_, i) => inicio + i * 60,
  );
  const alto = px(fin - inicio);
  const ancho = vista === "dia" ? "min-w-40" : "min-w-28";

  return (
    <>
      <div className="mt-4 overflow-x-auto rounded-xl border bg-card">
        <div className="flex min-w-max">
          {/* Eje de horas, fijo al desplazar de lado. */}
          <div className="sticky left-0 z-20 w-14 shrink-0 border-r bg-card">
            <div className="h-14 border-b" />
            <div className="relative" style={{ height: alto }}>
              {horas.map((m) => (
                <span
                  key={m}
                  className="absolute right-2 -translate-y-1/2 text-xs text-muted-foreground tabular-nums first:translate-y-0"
                  style={{ top: px(m - inicio) }}
                >
                  {hora(m)}
                </span>
              ))}
            </div>
          </div>

          {columnas.map((columna) => {
            const lista = activas(columna);
            const sinAtencion =
              columna.tramos.length === 0 && lista.length === 0;
            return (
              <div
                key={columna.clave}
                className={cn("flex-1 border-r last:border-r-0", ancho)}
              >
                <div
                  className={cn(
                    "sticky top-0 flex h-14 items-center gap-2 border-b px-3",
                    columna.esHoy && "bg-primary/5",
                  )}
                >
                  {columna.foto && (
                    <span className="relative size-8 shrink-0 overflow-hidden rounded-full bg-secondary">
                      <Image
                        src={columna.foto}
                        // Fotos de otros sitios se muestran tal cual, sin optimizar.
                        unoptimized={!columna.foto.startsWith("/")}
                        alt=""
                        fill
                        sizes="32px"
                        className="object-cover object-[center_15%]"
                      />
                    </span>
                  )}
                  <span className="min-w-0">
                    <span
                      className={cn(
                        "block truncate text-sm font-semibold capitalize",
                        columna.esHoy && "text-primary",
                      )}
                    >
                      {columna.titulo}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {lista.length === 1 ? "1 cita" : `${lista.length} citas`}
                    </span>
                  </span>
                </div>

                <div className="relative bg-muted/70" style={{ height: alto }}>
                  {/* Horario de atención: fondo claro. */}
                  {columna.tramos.map((t) => (
                    <div
                      key={t.desde}
                      className="absolute inset-x-0 bg-card"
                      style={{
                        top: px(t.desde - inicio),
                        height: px(t.hasta - t.desde),
                      }}
                    />
                  ))}
                  {/* Líneas de cada hora. */}
                  {horas.map((m) => (
                    <div
                      key={m}
                      aria-hidden="true"
                      className="absolute inset-x-0 border-t border-border/70"
                      style={{ top: px(m - inicio) }}
                    />
                  ))}
                  {columna.libres.map((libre) => (
                    <div
                      key={libre.id}
                      className="absolute inset-x-1 overflow-hidden rounded-md border border-dashed border-muted-foreground/40 bg-[repeating-linear-gradient(135deg,transparent_0_8px,color-mix(in_oklch,var(--muted-foreground)_12%,transparent)_8px_16px)] px-2 py-1 text-xs text-muted-foreground"
                      style={{
                        top: px(Math.max(libre.desde, inicio) - inicio),
                        height: px(
                          Math.min(libre.hasta, fin) -
                            Math.max(libre.desde, inicio),
                        ),
                      }}
                    >
                      <span className="font-semibold">Libre</span>
                      {libre.motivo && ` · ${libre.motivo}`}
                    </div>
                  ))}
                  {sinAtencion && columna.libres.length === 0 && (
                    <p className="absolute inset-x-0 top-6 px-3 text-center text-sm text-muted-foreground">
                      No atiende este día
                    </p>
                  )}

                  {lista.map((c) => {
                    const desde = minutoDe(c.time);
                    const duracion = c.service.durationMinutes;
                    const pendiente =
                      c.status === "CONFIRMED" &&
                      ahora !== null &&
                      new Date(c.endsAt) < new Date();
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setElegida(c.id)}
                        aria-label={`${c.time} a ${c.endTime}, ${c.clientName}, ${c.service.name}, ${ESTADOS[c.status].etiqueta}${pendiente ? ", sin marcar" : ""}`}
                        className={cn(
                          "absolute inset-x-1 z-[1] overflow-hidden rounded-md border-l-4 px-2 py-1 text-left text-xs shadow-xs transition-shadow outline-none hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50",
                          ESTADOS[c.status].bloque,
                          pendiente && "ring-2 ring-amber-500/70",
                        )}
                        style={{
                          top: px(desde - inicio) + 1,
                          height: px(duracion) - 2,
                        }}
                      >
                        <span className="block truncate font-semibold">
                          <span className="tabular-nums">{c.time}</span>{" "}
                          {c.clientName}
                        </span>
                        {duracion >= 45 && (
                          <span className="block truncate text-muted-foreground">
                            {c.service.name}
                          </span>
                        )}
                      </button>
                    );
                  })}

                  {/* Línea de la hora actual: pasa por detrás de las citas para no tachar nombres. */}
                  {ahora &&
                    ahora.fecha === columna.fecha &&
                    ahora.minuto >= inicio &&
                    ahora.minuto <= fin && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 border-t-2 border-destructive"
                        style={{ top: px(ahora.minuto - inicio) }}
                      >
                        <span className="absolute -top-1.5 -left-1 size-3 rounded-full bg-destructive" />
                      </div>
                    )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
        {(["CONFIRMED", "DONE", "NO_SHOW"] as const).map((estado) => (
          <span key={estado} className="inline-flex items-center gap-1.5">
            <span
              className={cn(
                "size-3 rounded-sm border-l-4",
                ESTADOS[estado].bloque,
              )}
            />
            {ESTADOS[estado].etiqueta}
          </span>
        ))}
        <span className="inline-flex items-center gap-1.5">
          <span className="size-3 rounded-sm ring-2 ring-amber-500/70" />
          Ya pasó y falta marcarla
        </span>
      </div>

      {canceladas.length > 0 && (
        <details className="mt-6 rounded-xl border bg-card">
          <summary className="cursor-pointer px-5 py-3 text-sm font-semibold">
            Canceladas ({canceladas.length})
          </summary>
          <ul className="divide-y border-t">
            {canceladas.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => setElegida(c.id)}
                  className="flex w-full items-center gap-4 px-5 py-3 text-left text-sm hover:bg-muted/60"
                >
                  <span className="w-24 shrink-0 text-muted-foreground capitalize tabular-nums">
                    {vista === "semana" &&
                      `${c.date.slice(8)}/${c.date.slice(5, 7)} `}
                    {c.time}
                  </span>
                  <span className="min-w-0 flex-1 truncate">
                    {c.clientName} · {c.service.name}
                    {vista === "dia" && ` · ${c.professional.name}`}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}

      <DetalleCita
        cita={cita}
        profesionales={profesionales}
        onCerrar={() => setElegida(null)}
      />
    </>
  );
}

function minutoDe(hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}
