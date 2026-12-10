"use client";

import { cn } from "cn";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  type DisponibilidadDias,
  type Horario,
  pedir,
  type Servicio,
} from "@/lib/api";
import {
  fechaEnPalabras,
  hoyEnLima,
  partesFecha,
  sumarDias,
} from "@/lib/formato";

/** Días que se muestran: hoy y los 13 siguientes (lo máximo que da la API). */
const DIAS = 14;

export function ElegirHorario({
  servicio,
  profesionalId,
  fecha,
  horario,
  onFecha,
  onHorario,
}: {
  servicio: Servicio;
  /** null = cualquier profesional. */
  profesionalId: string | null;
  fecha: string | null;
  horario: Horario | null;
  onFecha: (fecha: string) => void;
  onHorario: (horario: Horario) => void;
}) {
  const dias = useMemo(() => {
    const hoy = hoyEnLima();
    return Array.from({ length: DIAS }, (_, i) => sumarDias(hoy, i));
  }, []);
  // Horarios por día; undefined mientras carga.
  const [porDia, setPorDia] = useState<Record<string, Horario[]> | "error">();
  const [intento, setIntento] = useState(0);

  // Las dos semanas en un solo pedido, para marcar los días sin horarios.
  useEffect(() => {
    let vigente = true;
    const params = new URLSearchParams({
      serviceId: servicio.id,
      from: dias[0],
      days: String(DIAS),
      ...(profesionalId && { professionalId: profesionalId }),
    });
    pedir<DisponibilidadDias>(`/availability/days?${params}`).then(
      (datos) =>
        vigente &&
        setPorDia(Object.fromEntries(datos.days.map((d) => [d.date, d.slots]))),
      () => vigente && setPorDia("error"),
    );
    return () => {
      vigente = false;
    };
  }, [dias, servicio.id, profesionalId, intento]);

  const cargado = porDia && porDia !== "error" ? porDia : undefined;
  const libres = (dia: string) => cargado?.[dia]?.length;

  // Sin día elegido (o si el elegido se quedó sin horarios), va el primero
  // que tenga horarios.
  const elegido = !cargado
    ? null
    : fecha && (libres(fecha) ?? 0) > 0
      ? fecha
      : (dias.find((d) => (libres(d) ?? 0) > 0) ?? dias[0]);
  useEffect(() => {
    if (elegido && elegido !== fecha) onFecha(elegido);
  }, [elegido, fecha, onFecha]);

  const estado =
    porDia === "error" ? "error" : elegido ? cargado?.[elegido] : undefined;
  const slots = Array.isArray(estado) ? estado : [];
  const grupos = [
    { nombre: "Mañana", horarios: slots.filter((s) => s.time < "12:00") },
    { nombre: "Tarde", horarios: slots.filter((s) => s.time >= "12:00") },
  ].filter((g) => g.horarios.length > 0);

  return (
    <div>
      <p id="titulo-dias" className="text-sm font-medium text-muted-foreground">
        Elige el día
      </p>
      {/* Tira de días con desplazamiento lateral en el celular. */}
      <ul
        aria-labelledby="titulo-dias"
        className="-mx-4 mt-2 flex snap-x gap-2 overflow-x-auto px-4 pb-2 sm:mx-0 sm:flex-wrap sm:px-0"
      >
        {dias.map((dia, i) => {
          const partes = partesFecha(dia);
          const cantidad = libres(dia);
          const sinHorarios = cantidad === 0;
          return (
            <li key={dia} className="snap-start">
              <button
                type="button"
                onClick={() => onFecha(dia)}
                disabled={sinHorarios}
                aria-pressed={dia === elegido}
                aria-label={`${fechaEnPalabras(dia)}: ${
                  cantidad === undefined
                    ? "cargando"
                    : sinHorarios
                      ? "sin horarios libres"
                      : `${cantidad} horarios libres`
                }`}
                className={cn(
                  "flex h-20 w-16 flex-col items-center justify-center rounded-xl border bg-card text-sm transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                  dia === elegido
                    ? "border-primary bg-primary text-primary-foreground"
                    : "hover:border-primary/50",
                  sinHorarios && "border-dashed bg-transparent opacity-50",
                )}
              >
                <span className="text-xs capitalize">
                  {i === 0 ? "Hoy" : i === 1 ? "Mañ." : partes.semana}
                </span>
                <span className="text-xl leading-tight font-semibold">
                  {partes.dia}
                </span>
                <span className="text-xs">{partes.mes}</span>
              </button>
            </li>
          );
        })}
      </ul>

      <div className="mt-6" aria-live="polite">
        {estado === "error" ? (
          <div className="rounded-lg border bg-card p-4">
            <p className="text-muted-foreground">
              No pudimos cargar los horarios. Revisa tu conexión y vuelve a
              intentarlo.
            </p>
            <Button
              variant="outline"
              className="mt-3"
              onClick={() => {
                setPorDia(undefined);
                setIntento((n) => n + 1);
              }}
            >
              Reintentar
            </Button>
          </div>
        ) : !elegido || estado === undefined ? (
          <div
            className="grid grid-cols-3 gap-2 sm:grid-cols-4"
            aria-label="Cargando horarios"
          >
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i} className="h-12 animate-pulse rounded-lg bg-muted" />
            ))}
          </div>
        ) : slots.length === 0 ? (
          <p className="rounded-lg border bg-card p-4 text-muted-foreground">
            No quedan horarios libres para {fechaEnPalabras(elegido)}. Prueba
            con otro día{profesionalId ? " o con otro barbero" : ""}.
          </p>
        ) : (
          <>
            <p className="font-medium first-letter:uppercase">
              {fechaEnPalabras(elegido)}
            </p>
            {grupos.map((grupo) => (
              <div key={grupo.nombre} className="mt-4">
                <p className="text-sm text-muted-foreground">{grupo.nombre}</p>
                <ul className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {grupo.horarios.map((h) => (
                    <li key={h.start}>
                      <button
                        type="button"
                        onClick={() => onHorario(h)}
                        aria-pressed={h.start === horario?.start}
                        className={cn(
                          "h-12 w-full rounded-lg border bg-card font-semibold tabular-nums transition-colors outline-none hover:border-primary hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50",
                          h.start === horario?.start &&
                            "border-primary bg-primary text-primary-foreground hover:text-primary-foreground",
                        )}
                      >
                        {h.time}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
