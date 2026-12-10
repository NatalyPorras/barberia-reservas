"use client";

import { LoaderCircle, Pencil, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { borrarProfesional, guardarProfesional } from "@/app/panel/acciones";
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
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import type { ProfesionalPanel } from "@/lib/panel/tipos";
import { avisar } from "../avisar";

/** Crear (sin profesional) o editar el perfil que se ve en la web. */
export function FormularioProfesional({
  profesional,
}: {
  profesional?: ProfesionalPanel;
}) {
  const id = useId();
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [activo, setActivo] = useState(profesional?.active ?? true);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();

  const guardar = (datos: FormData) =>
    iniciar(async () => {
      const resultado = await guardarProfesional(profesional?.id ?? null, {
        name: String(datos.get("nombre") ?? ""),
        bio: String(datos.get("bio") ?? "") || null,
        photoUrl: String(datos.get("foto") ?? "") || null,
        active: activo,
      });
      if (!resultado.ok) {
        setError(resultado.error);
        return;
      }
      avisar(resultado);
      setAbierto(false);
      // Al crear, se va directo a cargar su horario.
      if (!profesional) router.push(`/panel/equipo/${resultado.datos.id}`);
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
        {profesional ? (
          <Button variant="outline">
            <Pencil aria-hidden="true" />
            Editar perfil
          </Button>
        ) : (
          <Button>
            <Plus aria-hidden="true" />
            Agregar profesional
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {profesional ? "Editar perfil" : "Agregar profesional"}
          </DialogTitle>
          <DialogDescription>
            El nombre, la foto y la presentación se ven en la web.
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
              defaultValue={profesional?.name}
              required
              maxLength={60}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor={`${id}-bio`}>
              Presentación{" "}
              <span className="text-muted-foreground">(opcional)</span>
            </Label>
            <Textarea
              id={`${id}-bio`}
              name="bio"
              defaultValue={profesional?.bio ?? ""}
              maxLength={300}
              rows={3}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor={`${id}-foto`}>
              Foto <span className="text-muted-foreground">(opcional)</span>
            </Label>
            <Input
              id={`${id}-foto`}
              name="foto"
              defaultValue={profesional?.photoUrl ?? ""}
              placeholder="https://… o /fotos/equipo/nombre.jpg"
              aria-describedby={`${id}-foto-ayuda`}
            />
            <p
              id={`${id}-foto-ayuda`}
              className="text-xs text-muted-foreground"
            >
              Dirección https de la imagen, o una ruta de la web.
            </p>
          </div>
          <label className="flex min-h-11 items-center gap-3 text-sm">
            <Switch checked={activo} onCheckedChange={setActivo} />
            Activo: aparece en la web y recibe reservas
          </label>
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

export function BorrarProfesional({
  profesional,
}: {
  profesional: ProfesionalPanel;
}) {
  const router = useRouter();
  const [pendiente, iniciar] = useTransition();
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="ghost" disabled={pendiente}>
          <Trash2 aria-hidden="true" />
          Borrar
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>¿Borrar a {profesional.name}?</AlertDialogTitle>
          <AlertDialogDescription>
            Si tiene citas, lo desactivamos en vez de borrarlo, para no perder
            el historial: deja de verse en la web y de recibir reservas.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Volver</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={() =>
              iniciar(async () => {
                const resultado = await borrarProfesional(profesional.id);
                avisar(resultado);
                if (resultado.ok && resultado.datos.result === "deleted") {
                  router.push("/panel/equipo");
                }
              })
            }
          >
            Borrar
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
