"use client";

import { LoaderCircle, Plus, Trash2, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useId, useState, useTransition } from "react";
import { agregarDiaLibre, quitarDiaLibre } from "@/app/panel/acciones";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { fechaEnPalabras, hoyEnLima, sumarDias } from "@/lib/formato";
import { enLima, hora, horasDelDia, isoDesdeLima } from "@/lib/panel/tiempo";
import type { DiaLibre } from "@/lib/panel/tipos";
import { avisar } from "../avisar";

const HORAS = horasDelDia();

/** "lunes 14 de diciembre al miércoles 16" o "viernes 11 de diciembre, 15:00 a 17:00". */
function describir(dia: DiaLibre) {
  const inicio = enLima(dia.startsAt);
  const fin = enLima(dia.endsAt);
  const diasEnteros = inicio.minuto === 0 && fin.minuto === 0;
  if (diasEnteros) {
    const ultimo = sumarDias(fin.fecha, -1);
    return ultimo === inicio.fecha
      ? fechaEnPalabras(inicio.fecha)
      : `${fechaEnPalabras(inicio.fecha)} al ${fechaEnPalabras(ultimo)}`;
  }
  if (inicio.fecha === fin.fecha) {
    return `${fechaEnPalabras(inicio.fecha)}, ${hora(inicio.minuto)} a ${hora(fin.minuto)}`;
  }
  return `${fechaEnPalabras(inicio.fecha)} ${hora(inicio.minuto)} al ${fechaEnPalabras(fin.fecha)} ${hora(fin.minuto)}`;
}

type Choque = { id: string; clientName: string; date: string; time: string };

export function DiasLibres({
  professionalId,
  dias,
}: {
  professionalId: string;
  dias: DiaLibre[];
}) {
  const id = useId();
  const hoy = hoyEnLima();
  const [abierto, setAbierto] = useState(false);
  const [desde, setDesde] = useState(hoy);
  const [hasta, setHasta] = useState(hoy);
  const [todoElDia, setTodoElDia] = useState(true);
  const [horaDesde, setHoraDesde] = useState(15 * 60);
  const [horaHasta, setHoraHasta] = useState(17 * 60);
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [choques, setChoques] = useState<Choque[]>([]);
  const [pendiente, iniciar] = useTransition();

  const agregar = () =>
    iniciar(async () => {
      setError(null);
      const resultado = await agregarDiaLibre(professionalId, {
        startsAt: isoDesdeLima(desde, todoElDia ? 0 : horaDesde),
        endsAt: todoElDia
          ? isoDesdeLima(sumarDias(hasta, 1), 0)
          : isoDesdeLima(hasta, horaHasta),
        reason: motivo.trim() || null,
      });
      if (!resultado.ok) {
        setError(resultado.error);
        return;
      }
      avisar(resultado);
      setChoques(resultado.datos.conflictingBookings);
      setAbierto(false);
      setMotivo("");
    });

  return (
    <div className="mt-4 grid gap-4">
      {choques.length > 0 && (
        <div
          role="alert"
          className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm"
        >
          <p className="flex items-center gap-2 font-semibold">
            <TriangleAlert
              aria-hidden="true"
              className="size-4 text-amber-600"
            />
            {choques.length === 1
              ? "Hay una cita en ese tiempo"
              : `Hay ${choques.length} citas en ese tiempo`}
          </p>
          <p className="mt-1 text-muted-foreground">
            Siguen confirmadas: muévelas o cancélalas desde la agenda.
          </p>
          <ul className="mt-2 grid gap-1">
            {choques.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/panel/agenda?fecha=${c.date}&profesional=${professionalId}&cita=${c.id}`}
                  className="font-medium text-primary underline-offset-4 hover:underline"
                >
                  <span className="inline-block first-letter:uppercase">
                    {fechaEnPalabras(c.date)}
                  </span>
                  , {c.time} · {c.clientName}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      {dias.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No hay días libres próximos.
        </p>
      ) : (
        <ul className="divide-y rounded-lg border">
          {dias.map((dia) => (
            <li key={dia.id} className="flex items-center gap-3 px-3 py-2">
              <div className="min-w-0 flex-1 text-sm">
                <p className="font-medium first-letter:uppercase">
                  {describir(dia)}
                </p>
                {dia.reason && (
                  <p className="text-muted-foreground">{dia.reason}</p>
                )}
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="size-10"
                aria-label="Quitar este día libre"
                disabled={pendiente}
                onClick={() =>
                  iniciar(async () => {
                    avisar(await quitarDiaLibre(dia.id));
                  })
                }
              >
                <Trash2 aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      )}

      {abierto ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            agregar();
          }}
          className="grid gap-3 rounded-lg border bg-muted/40 p-4"
        >
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label htmlFor={`${id}-desde`}>Desde</Label>
              <input
                id={`${id}-desde`}
                type="date"
                min={hoy}
                value={desde}
                required
                onChange={(e) => {
                  setDesde(e.target.value);
                  if (e.target.value > hasta) setHasta(e.target.value);
                }}
                className="h-9 rounded-lg border border-input bg-card px-2 text-sm"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor={`${id}-hasta`}>Hasta</Label>
              <input
                id={`${id}-hasta`}
                type="date"
                min={desde}
                value={hasta}
                required
                onChange={(e) => setHasta(e.target.value)}
                className="h-9 rounded-lg border border-input bg-card px-2 text-sm"
              />
            </div>
          </div>
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="size-4 accent-primary"
              checked={todoElDia}
              onChange={(e) => setTodoElDia(e.target.checked)}
            />
            {desde === hasta ? "Todo el día" : "Días completos"}
          </label>
          {!todoElDia && (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <select
                aria-label="Desde la hora"
                value={horaDesde}
                onChange={(e) => setHoraDesde(Number(e.target.value))}
                className="h-9 rounded-lg border border-input bg-card px-2 tabular-nums"
              >
                {HORAS.map((m) => (
                  <option key={m} value={m}>
                    {hora(m)}
                  </option>
                ))}
              </select>
              <span className="text-muted-foreground">a</span>
              <select
                aria-label="Hasta la hora"
                value={horaHasta}
                onChange={(e) => setHoraHasta(Number(e.target.value))}
                className="h-9 rounded-lg border border-input bg-card px-2 tabular-nums"
              >
                {HORAS.map((m) => (
                  <option key={m} value={m}>
                    {hora(m)}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="grid gap-2">
            <Label htmlFor={`${id}-motivo`}>
              Motivo <span className="text-muted-foreground">(opcional)</span>
            </Label>
            <Input
              id={`${id}-motivo`}
              value={motivo}
              maxLength={120}
              placeholder="Vacaciones, cita médica…"
              onChange={(e) => setMotivo(e.target.value)}
            />
          </div>
          {error && (
            <p role="alert" className="text-sm font-medium text-destructive">
              {error}
            </p>
          )}
          <div className="flex gap-2">
            <Button type="submit" disabled={pendiente}>
              {pendiente && (
                <LoaderCircle aria-hidden="true" className="animate-spin" />
              )}
              Agregar
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setAbierto(false);
                setError(null);
              }}
            >
              Cancelar
            </Button>
          </div>
        </form>
      ) : (
        <Button
          variant="outline"
          className="w-fit"
          onClick={() => {
            setAbierto(true);
            setChoques([]);
          }}
        >
          <Plus aria-hidden="true" />
          Agregar día libre
        </Button>
      )}
    </div>
  );
}
