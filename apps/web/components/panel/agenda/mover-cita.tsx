"use client";

import { LoaderCircle } from "lucide-react";
import { useId, useState, useTransition } from "react";
import { moverCita } from "@/app/panel/acciones";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Horario } from "@/lib/api";
import { fechaEnPalabras, hoyEnLima } from "@/lib/formato";
import type { CitaPanel, ProfesionalPanel } from "@/lib/panel/tipos";
import { avisar } from "../avisar";
import { HorariosLibres } from "./horarios-libres";

export function MoverCita({
  cita,
  profesionales,
  onListo,
}: {
  cita: CitaPanel;
  profesionales: ProfesionalPanel[];
  onListo: () => void;
}) {
  const id = useId();
  const hoy = hoyEnLima();
  const [fecha, setFecha] = useState(cita.date < hoy ? hoy : cita.date);
  const [profesionalId, setProfesionalId] = useState(cita.professional.id);
  const [horario, setHorario] = useState<Horario | null>(null);
  const [recarga, setRecarga] = useState(0);
  const [pendiente, iniciar] = useTransition();
  const activos = profesionales.filter((p) => p.active);

  const mover = () =>
    iniciar(async () => {
      if (!horario) return;
      const resultado = await moverCita(cita.id, {
        start: horario.start,
        professionalId: profesionalId,
      });
      if (avisar(resultado)) onListo();
      else if (!resultado.ok && resultado.ocupado) {
        // Otro tomó ese horario: se vuelven a pedir los libres.
        setHorario(null);
        setRecarga((n) => n + 1);
      }
    });

  return (
    <div className="grid gap-4 border-t pt-4">
      <p className="font-semibold">Mover la cita</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor={`${id}-fecha`}>Día</Label>
          <input
            id={`${id}-fecha`}
            type="date"
            min={hoy}
            value={fecha}
            onChange={(e) => {
              if (e.target.value) {
                setFecha(e.target.value);
                setHorario(null);
              }
            }}
            className="h-9 rounded-lg border border-input bg-card px-3 text-sm"
          />
        </div>
        {activos.length > 1 && (
          <div className="grid gap-2">
            <Label htmlFor={`${id}-prof`}>Con</Label>
            <Select
              value={profesionalId}
              onValueChange={(valor) => {
                setProfesionalId(valor);
                setHorario(null);
              }}
            >
              <SelectTrigger id={`${id}-prof`} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {activos.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>
      <div className="grid gap-2">
        <p className="text-sm text-muted-foreground first-letter:uppercase">
          Horarios libres · {fechaEnPalabras(fecha, hoy)}
        </p>
        <HorariosLibres
          serviceId={cita.service.id}
          professionalId={profesionalId}
          fecha={fecha}
          elegido={horario?.start ?? null}
          onElegir={setHorario}
          recarga={recarga}
        />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="ghost" onClick={onListo} disabled={pendiente}>
          Volver
        </Button>
        <Button onClick={mover} disabled={!horario || pendiente}>
          {pendiente && (
            <LoaderCircle aria-hidden="true" className="animate-spin" />
          )}
          {horario ? `Mover a las ${horario.time}` : "Elige un horario"}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        Le enviamos un correo al cliente con el nuevo horario.
      </p>
    </div>
  );
}
