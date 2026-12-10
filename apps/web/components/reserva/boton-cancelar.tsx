"use client";

import { CircleCheck, LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ErrorApi, pedir } from "@/lib/api";

export function BotonCancelar({ token }: { token: string }) {
  const [estado, setEstado] = useState<"listo" | "enviando" | "hecho">("listo");
  const [error, setError] = useState<string | null>(null);

  const cancelar = async () => {
    setEstado("enviando");
    setError(null);
    try {
      await pedir(`/bookings/cancel/${encodeURIComponent(token)}`, {
        method: "POST",
      });
      setEstado("hecho");
    } catch (e) {
      setEstado("listo");
      setError(
        e instanceof ErrorApi
          ? e.message
          : "Algo salió mal. Inténtalo de nuevo en un momento.",
      );
    }
  };

  if (estado === "hecho") {
    return (
      <div role="status" className="rounded-xl border bg-card p-5">
        <p className="flex items-center gap-2 text-lg font-semibold">
          <CircleCheck aria-hidden="true" className="size-6 text-exito" />
          Listo, cancelamos tu cita.
        </p>
        <p className="mt-1 text-muted-foreground">
          Te enviamos un correo con la confirmación. ¡Te esperamos otro día!
        </p>
        <Button asChild size="lg" variant="outline" className="mt-4">
          <Link href="/reservar">Reservar otra cita</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="grid gap-3 sm:flex sm:items-center">
      <Button
        size="lg"
        variant="destructive"
        onClick={cancelar}
        disabled={estado === "enviando"}
      >
        {estado === "enviando" && (
          <LoaderCircle aria-hidden="true" className="animate-spin" />
        )}
        Sí, cancelar mi cita
      </Button>
      <Button asChild size="lg" variant="ghost">
        <Link href="/">No, mantenerla</Link>
      </Button>
      {error && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
