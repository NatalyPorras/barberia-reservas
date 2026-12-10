"use client";

import { cn } from "cn";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { sumarDias } from "@/lib/formato";
import type { ProfesionalPanel } from "@/lib/panel/tipos";

const TODOS = "todos";

export function ControlesAgenda({
  fecha,
  hoy,
  vista,
  profesionalId,
  profesionales,
}: {
  fecha: string;
  hoy: string;
  vista: "dia" | "semana";
  profesionalId?: string;
  /** Vacío para un barbero: solo ve su agenda. */
  profesionales: ProfesionalPanel[];
}) {
  const router = useRouter();
  const enlace = (cambios: {
    fecha?: string;
    vista?: string;
    profesional?: string | null;
  }) => {
    const params = new URLSearchParams();
    const f = cambios.fecha ?? fecha;
    const v = cambios.vista ?? vista;
    const p =
      cambios.profesional === undefined ? profesionalId : cambios.profesional;
    if (f !== hoy) params.set("fecha", f);
    if (v === "semana") params.set("vista", "semana");
    if (p) params.set("profesional", p);
    const query = params.toString();
    return `/panel/agenda${query ? `?${query}` : ""}`;
  };
  const paso = vista === "dia" ? 1 : 7;

  return (
    <div className="mt-6 flex flex-wrap items-center gap-2">
      <div className="flex items-center gap-1">
        <Button asChild variant="outline" size="icon" className="size-10">
          <Link href={enlace({ fecha: sumarDias(fecha, -paso) })}>
            <ChevronLeft aria-hidden="true" />
            <span className="sr-only">
              {vista === "dia" ? "Día anterior" : "Semana anterior"}
            </span>
          </Link>
        </Button>
        <Button asChild variant="outline" className="h-10">
          <Link href={enlace({ fecha: hoy })}>Hoy</Link>
        </Button>
        <Button asChild variant="outline" size="icon" className="size-10">
          <Link href={enlace({ fecha: sumarDias(fecha, paso) })}>
            <ChevronRight aria-hidden="true" />
            <span className="sr-only">
              {vista === "dia" ? "Día siguiente" : "Semana siguiente"}
            </span>
          </Link>
        </Button>
      </div>

      <label className="sr-only" htmlFor="ir-a-fecha">
        Ir a una fecha
      </label>
      <input
        id="ir-a-fecha"
        type="date"
        value={fecha}
        onChange={(e) => {
          if (e.target.value) router.push(enlace({ fecha: e.target.value }));
        }}
        className="h-10 rounded-lg border border-input bg-card px-3 text-sm"
      />

      <div
        role="group"
        aria-label="Vista"
        className="flex h-10 items-center rounded-lg border bg-card p-1"
      >
        {(
          [
            ["dia", "Día"],
            ["semana", "Semana"],
          ] as const
        ).map(([valor, nombre]) => (
          <Link
            key={valor}
            href={enlace({ vista: valor })}
            aria-current={vista === valor ? "page" : undefined}
            className={cn(
              "flex h-8 items-center rounded-md px-3 text-sm font-medium text-muted-foreground",
              vista === valor && "bg-secondary text-secondary-foreground",
            )}
          >
            {nombre}
          </Link>
        ))}
      </div>

      {profesionales.length > 0 && (
        <Select
          value={profesionalId ?? TODOS}
          onValueChange={(valor) =>
            router.push(enlace({ profesional: valor === TODOS ? null : valor }))
          }
        >
          <SelectTrigger className="h-10 w-48 bg-card" aria-label="Profesional">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {vista === "dia" && (
              <SelectItem value={TODOS}>Todo el equipo</SelectItem>
            )}
            {profesionales.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </div>
  );
}
