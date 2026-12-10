"use client";

import { LoaderCircle, Plus } from "lucide-react";
import { useId, useState, useTransition } from "react";
import { crearCita } from "@/app/panel/acciones";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Horario } from "@/lib/api";
import { duracion, hoyEnLima, precioCorto } from "@/lib/formato";
import type { ProfesionalPanel, ServicioPanel } from "@/lib/panel/tipos";
import { avisar } from "../avisar";
import { HorariosLibres } from "./horarios-libres";

/** Cita tomada por teléfono, WhatsApp o en el local. */
export function NuevaCita({
  servicios,
  profesionales,
  fecha: fechaInicial,
  profesionalId: profesionalInicial,
}: {
  servicios: ServicioPanel[];
  profesionales: ProfesionalPanel[];
  fecha: string;
  profesionalId?: string;
}) {
  const id = useId();
  const activos = profesionales.filter((p) => p.active);
  const [abierto, setAbierto] = useState(false);
  const [servicioId, setServicioId] = useState(servicios[0]?.id ?? "");
  const [profesionalId, setProfesionalId] = useState(
    profesionalInicial ?? activos[0]?.id ?? "",
  );
  const [fecha, setFecha] = useState(fechaInicial);
  const [horario, setHorario] = useState<Horario | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [recarga, setRecarga] = useState(0);
  const [pendiente, iniciar] = useTransition();

  const reiniciar = () => {
    setHorario(null);
    setError(null);
    setFecha(fechaInicial);
    setProfesionalId(profesionalInicial ?? activos[0]?.id ?? "");
  };

  const guardar = (datos: FormData) =>
    iniciar(async () => {
      if (!horario) {
        setError("Elige un horario.");
        return;
      }
      const resultado = await crearCita({
        serviceId: servicioId,
        professionalId: profesionalId,
        start: horario.start,
        clientName: String(datos.get("nombre") ?? ""),
        clientPhone: String(datos.get("telefono") ?? ""),
        clientEmail: String(datos.get("correo") ?? ""),
      });
      if (resultado.ok) {
        avisar(resultado);
        setAbierto(false);
        reiniciar();
      } else {
        setError(resultado.error);
        // Si el horario se ocupó, se vuelven a pedir los libres.
        if (resultado.ocupado) {
          setHorario(null);
          setRecarga((n) => n + 1);
        }
      }
    });

  return (
    <Dialog
      open={abierto}
      onOpenChange={(valor) => {
        setAbierto(valor);
        if (!valor) reiniciar();
      }}
    >
      <DialogTrigger asChild>
        <Button>
          <Plus aria-hidden="true" />
          Nueva cita
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Nueva cita</DialogTitle>
          <DialogDescription>
            Para reservas por teléfono, WhatsApp o en el local. El cliente
            recibe la confirmación por correo.
          </DialogDescription>
        </DialogHeader>

        <form
          // onSubmit y no action: así React no borra lo escrito si hay un error.
          onSubmit={(e) => {
            e.preventDefault();
            guardar(new FormData(e.currentTarget));
          }}
          className="grid gap-4"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor={`${id}-servicio`}>Servicio</Label>
              <Select
                value={servicioId}
                onValueChange={(v) => {
                  setServicioId(v);
                  setHorario(null);
                }}
              >
                <SelectTrigger id={`${id}-servicio`} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {servicios.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name} · {duracion(s.durationMinutes)} ·{" "}
                      {precioCorto(s.priceCents)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor={`${id}-prof`}>Con</Label>
              <Select
                value={profesionalId}
                onValueChange={(v) => {
                  setProfesionalId(v);
                  setHorario(null);
                }}
                disabled={activos.length < 2}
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
          </div>

          <div className="grid gap-2">
            <Label htmlFor={`${id}-fecha`}>Día</Label>
            <input
              id={`${id}-fecha`}
              type="date"
              min={hoyEnLima()}
              value={fecha}
              onChange={(e) => {
                if (e.target.value) {
                  setFecha(e.target.value);
                  setHorario(null);
                }
              }}
              className="h-9 w-full rounded-lg border border-input bg-card px-3 text-sm sm:w-48"
            />
          </div>

          {servicioId && profesionalId && (
            <fieldset className="grid gap-2">
              <legend className="mb-2 text-sm font-medium">Hora</legend>
              <HorariosLibres
                serviceId={servicioId}
                professionalId={profesionalId}
                fecha={fecha}
                elegido={horario?.start ?? null}
                recarga={recarga}
                onElegir={(h) => {
                  setHorario(h);
                  setError(null);
                }}
              />
            </fieldset>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="grid gap-2 sm:col-span-2">
              <Label htmlFor={`${id}-nombre`}>Nombre del cliente</Label>
              <Input
                id={`${id}-nombre`}
                name="nombre"
                autoComplete="off"
                required
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor={`${id}-telefono`}>Celular</Label>
              <Input
                id={`${id}-telefono`}
                name="telefono"
                type="tel"
                inputMode="tel"
                autoComplete="off"
                required
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor={`${id}-correo`}>Correo</Label>
              <Input
                id={`${id}-correo`}
                name="correo"
                type="email"
                autoComplete="off"
                autoCapitalize="none"
                required
              />
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive"
            >
              {error}
            </p>
          )}

          <DialogFooter>
            <Button type="submit" disabled={pendiente}>
              {pendiente && (
                <LoaderCircle aria-hidden="true" className="animate-spin" />
              )}
              {horario ? `Reservar a las ${horario.time}` : "Reservar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
