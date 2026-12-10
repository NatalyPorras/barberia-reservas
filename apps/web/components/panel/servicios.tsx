"use client";

import { cn } from "cn";
import { LoaderCircle, Pencil, Plus, Trash2 } from "lucide-react";
import { useId, useState, useTransition } from "react";
import {
  activarServicio,
  borrarServicio,
  guardarServicio,
} from "@/app/panel/acciones";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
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
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { duracion, precio } from "@/lib/formato";
import type { ServicioPanel } from "@/lib/panel/tipos";
import { avisar } from "./avisar";

const DURACIONES = Array.from({ length: 16 }, (_, i) => (i + 1) * 15);

export function ListaServicios({ servicios }: { servicios: ServicioPanel[] }) {
  const [pendiente, iniciar] = useTransition();

  if (servicios.length === 0) {
    return (
      <p className="mt-8 rounded-xl border bg-card p-6 text-muted-foreground">
        Todavía no hay servicios. Agrega el primero para empezar a recibir
        reservas.
      </p>
    );
  }

  return (
    <ul className="mt-8 grid gap-3">
      {servicios.map((s) => (
        <li
          key={s.id}
          className={cn(
            "flex flex-wrap items-center gap-x-6 gap-y-3 rounded-xl border bg-card p-4 sm:p-5",
            !s.active && "bg-muted/50",
          )}
        >
          <div className="min-w-0 flex-1 basis-60">
            <p className="flex flex-wrap items-center gap-2 font-semibold">
              {s.name}
              {!s.active && (
                <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                  No se puede reservar
                </span>
              )}
            </p>
            {s.description && (
              <p className="mt-1 text-sm text-muted-foreground">
                {s.description}
              </p>
            )}
          </div>
          <p className="w-20 text-sm text-muted-foreground tabular-nums">
            {duracion(s.durationMinutes)}
          </p>
          <p className="w-24 text-right font-semibold tabular-nums">
            {precio(s.priceCents)}
          </p>
          <div className="flex items-center gap-1">
            <label className="mr-2 flex min-h-11 items-center gap-2 text-sm">
              <Switch
                checked={s.active}
                disabled={pendiente}
                onCheckedChange={(activo) =>
                  iniciar(async () => {
                    avisar(await activarServicio(s.id, activo));
                  })
                }
              />
              <span className="sr-only sm:not-sr-only">Activo</span>
            </label>
            <FormularioServicio servicio={s} />
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-10"
                  aria-label={`Borrar ${s.name}`}
                  disabled={pendiente}
                >
                  <Trash2 aria-hidden="true" />
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>¿Borrar «{s.name}»?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Si ya tiene citas, lo desactivamos en vez de borrarlo, para
                    no perder el historial. Las citas que ya están reservadas se
                    mantienen.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Volver</AlertDialogCancel>
                  <AlertDialogAction
                    variant="destructive"
                    onClick={() =>
                      iniciar(async () => {
                        avisar(await borrarServicio(s.id));
                      })
                    }
                  >
                    Borrar
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Crear (sin servicio) o editar un servicio. */
export function FormularioServicio({ servicio }: { servicio?: ServicioPanel }) {
  const id = useId();
  const [abierto, setAbierto] = useState(false);
  const [minutos, setMinutos] = useState(
    String(servicio?.durationMinutes ?? 30),
  );
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();

  const guardar = (datos: FormData) =>
    iniciar(async () => {
      const soles = Number(String(datos.get("precio")).replace(",", "."));
      if (!Number.isFinite(soles)) {
        setError("Escribe el precio en soles, por ejemplo 35 o 35.50.");
        return;
      }
      const resultado = await guardarServicio(servicio?.id ?? null, {
        name: String(datos.get("nombre") ?? ""),
        description: String(datos.get("descripcion") ?? "") || null,
        durationMinutes: Number(minutos),
        priceCents: Math.round(soles * 100),
        active: servicio?.active ?? true,
      });
      if (resultado.ok) {
        avisar(resultado);
        setAbierto(false);
      } else {
        setError(resultado.error);
      }
    });

  return (
    <Dialog
      open={abierto}
      onOpenChange={(valor) => {
        setAbierto(valor);
        setError(null);
      }}
    >
      <DialogTrigger asChild>
        {servicio ? (
          <Button
            variant="ghost"
            size="icon"
            className="size-10"
            aria-label={`Editar ${servicio.name}`}
          >
            <Pencil aria-hidden="true" />
          </Button>
        ) : (
          <Button>
            <Plus aria-hidden="true" />
            Nuevo servicio
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {servicio ? "Editar servicio" : "Nuevo servicio"}
          </DialogTitle>
          <DialogDescription>
            Los cambios se ven en la web en unos segundos. Las citas ya
            reservadas mantienen su precio.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            guardar(new FormData(e.currentTarget));
          }}
          className="grid gap-4"
        >
          <div className="grid gap-2">
            <Label htmlFor={`${id}-nombre`}>Nombre</Label>
            <Input
              id={`${id}-nombre`}
              name="nombre"
              defaultValue={servicio?.name}
              required
              maxLength={60}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor={`${id}-descripcion`}>
              Descripción{" "}
              <span className="text-muted-foreground">(opcional)</span>
            </Label>
            <Textarea
              id={`${id}-descripcion`}
              name="descripcion"
              defaultValue={servicio?.description ?? ""}
              maxLength={200}
              rows={2}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label htmlFor={`${id}-duracion`}>Duración</Label>
              <Select value={minutos} onValueChange={setMinutos}>
                <SelectTrigger id={`${id}-duracion`} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DURACIONES.map((m) => (
                    <SelectItem key={m} value={String(m)}>
                      {duracion(m)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor={`${id}-precio`}>Precio (S/)</Label>
              <Input
                id={`${id}-precio`}
                name="precio"
                inputMode="decimal"
                defaultValue={
                  servicio ? String(servicio.priceCents / 100) : undefined
                }
                placeholder="35"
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
              Guardar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
