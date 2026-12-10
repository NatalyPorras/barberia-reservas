import type { Metadata } from "next";
import Link from "next/link";
import { Cabecera } from "@/components/cabecera";
import { Pie } from "@/components/pie";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Página no encontrada" };

export default function NoEncontrada() {
  return (
    <>
      <Cabecera />
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-4 py-20 sm:px-6">
        <p className="text-sm font-semibold tracking-[0.2em] text-primary uppercase">
          Error 404
        </p>
        <h1 className="mt-2 text-4xl font-semibold">Esta página no existe</h1>
        <p className="mt-3 text-lg text-muted-foreground">
          Puede que el enlace esté mal escrito. Desde aquí puedes reservar tu
          cita o volver al inicio.
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Button asChild size="lg">
            <Link href="/reservar">Reservar cita</Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link href="/">Ir al inicio</Link>
          </Button>
        </div>
      </main>
      <Pie />
    </>
  );
}
