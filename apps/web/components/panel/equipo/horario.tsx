"use client";

import { cn } from "cn";
import { LoaderCircle, Plus, X } from "lucide-react";
import { useState, useTransition } from "react";
import { guardarHorario } from "@/app/panel/acciones";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  DIAS_SEMANA,
  hora,
  horasDelDia,
  ORDEN_SEMANA,
} from "@/lib/panel/tiempo";
import type { Tramo } from "@/lib/panel/tipos";
import { avisar } from "../avisar";

type PorDia = Record<number, { desde: number; hasta: number }[]>;

const HORAS = horasDelDia();
const MAX_TRAMOS = 3;

function agrupar(tramos: Tramo[]): PorDia {
  const dias: PorDia = Object.fromEntries(ORDEN_SEMANA.map((d) => [d, []]));
  for (const t of tramos) {
    dias[t.dayOfWeek].push({ desde: t.startMinute, hasta: t.endMinute });
  }
  return dias;
}

/** Revisa el horario antes de mandarlo; la API vuelve a revisarlo. */
function problema(dias: PorDia) {
  for (const d of ORDEN_SEMANA) {
    const lista = [...dias[d]].sort((a, b) => a.desde - b.desde);
    for (const [i, t] of lista.entries()) {
      if (t.hasta <= t.desde) {
        return `${DIAS_SEMANA[d]}: cada tramo debe terminar después de empezar.`;
      }
      if (i > 0 && t.desde < lista[i - 1].hasta) {
        return `${DIAS_SEMANA[d]}: hay tramos que se superponen.`;
      }
    }
  }
  return null;
}

export function EditorHorario({
  professionalId,
  tramos,
  editable,
}: {
  professionalId: string;
  tramos: Tramo[];
  editable: boolean;
}) {
  const [dias, setDias] = useState(() => agrupar(tramos));
  const [cambiado, setCambiado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();

  const cambiar = (dia: number, lista: PorDia[number]) => {
    setDias((previo) => ({ ...previo, [dia]: lista }));
    setCambiado(true);
    setError(null);
  };

  const guardar = () => {
    const mensaje = problema(dias);
    if (mensaje) {
      setError(mensaje);
      return;
    }
    iniciar(async () => {
      const resultado = await guardarHorario(
        professionalId,
        ORDEN_SEMANA.flatMap((d) =>
          dias[d].map((t) => ({
            dayOfWeek: d,
            startMinute: t.desde,
            endMinute: t.hasta,
          })),
        ),
      );
      if (avisar(resultado)) setCambiado(false);
      else if (!resultado.ok) setError(resultado.error);
    });
  };

  return (
    <div className="mt-4">
      <ul className="divide-y">
        {ORDEN_SEMANA.map((d) => {
          const lista = dias[d];
          const atiende = lista.length > 0;
          return (
            <li
              key={d}
              className="flex flex-wrap items-start gap-x-4 gap-y-2 py-3"
            >
              <div className="flex w-36 items-center gap-3">
                {editable && (
                  <Switch
                    checked={atiende}
                    aria-label={`Atiende los ${DIAS_SEMANA[d].toLowerCase()}`}
                    onCheckedChange={(si) =>
                      cambiar(d, si ? [{ desde: 600, hasta: 1140 }] : [])
                    }
                  />
                )}
                <span
                  className={cn(
                    "font-medium",
                    !atiende && "text-muted-foreground",
                  )}
                >
                  {DIAS_SEMANA[d]}
                </span>
              </div>

              <div className="grid flex-1 gap-2">
                {!atiende && (
                  <span className="text-sm text-muted-foreground">
                    No atiende
                  </span>
                )}
                {lista.map((t, i) =>
                  editable ? (
                    <div key={i} className="flex flex-wrap items-center gap-2">
                      <SelectorHora
                        valor={t.desde}
                        etiqueta={`${DIAS_SEMANA[d]}, tramo ${i + 1}: desde`}
                        onCambio={(desde) =>
                          cambiar(
                            d,
                            lista.map((x, j) =>
                              j === i ? { ...x, desde } : x,
                            ),
                          )
                        }
                      />
                      <span className="text-sm text-muted-foreground">a</span>
                      <SelectorHora
                        valor={t.hasta}
                        etiqueta={`${DIAS_SEMANA[d]}, tramo ${i + 1}: hasta`}
                        onCambio={(hasta) =>
                          cambiar(
                            d,
                            lista.map((x, j) =>
                              j === i ? { ...x, hasta } : x,
                            ),
                          )
                        }
                      />
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-9"
                        aria-label={`Quitar tramo ${i + 1} del ${DIAS_SEMANA[d].toLowerCase()}`}
                        onClick={() =>
                          cambiar(
                            d,
                            lista.filter((_, j) => j !== i),
                          )
                        }
                      >
                        <X aria-hidden="true" />
                      </Button>
                    </div>
                  ) : (
                    <span key={i} className="text-sm tabular-nums">
                      {hora(t.desde)} a {hora(t.hasta)}
                    </span>
                  ),
                )}
                {editable && atiende && lista.length < MAX_TRAMOS && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-fit text-primary"
                    onClick={() => {
                      const ultimo = lista[lista.length - 1];
                      const desde = Math.min(ultimo.hasta + 60, 22 * 60);
                      cambiar(d, [
                        ...lista,
                        { desde, hasta: Math.min(desde + 120, 23 * 60) },
                      ]);
                    }}
                  >
                    <Plus aria-hidden="true" />
                    Agregar tramo (por ejemplo, después del almuerzo)
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      {editable && (
        <div className="mt-4 flex flex-wrap items-center gap-3 border-t pt-4">
          <Button onClick={guardar} disabled={!cambiado || pendiente}>
            {pendiente && (
              <LoaderCircle aria-hidden="true" className="animate-spin" />
            )}
            Guardar horario
          </Button>
          {cambiado && !error && (
            <span className="text-sm text-muted-foreground">
              Tienes cambios sin guardar.
            </span>
          )}
          {error && (
            <p role="alert" className="text-sm font-medium text-destructive">
              {error}
            </p>
          )}
          <p className="w-full text-xs text-muted-foreground">
            Las citas ya reservadas no se mueven si cambias el horario.
          </p>
        </div>
      )}
    </div>
  );
}

function SelectorHora({
  valor,
  etiqueta,
  onCambio,
}: {
  valor: number;
  etiqueta: string;
  onCambio: (minuto: number) => void;
}) {
  return (
    <select
      aria-label={etiqueta}
      value={valor}
      onChange={(e) => onCambio(Number(e.target.value))}
      className="h-9 rounded-lg border border-input bg-card px-2 text-sm tabular-nums"
    >
      {HORAS.map((m) => (
        <option key={m} value={m}>
          {hora(m)}
        </option>
      ))}
    </select>
  );
}
