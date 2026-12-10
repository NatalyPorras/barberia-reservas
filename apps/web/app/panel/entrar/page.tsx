import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FormularioEntrar } from "@/components/panel/formulario-entrar";
import { Marca } from "@/components/marca";

export const metadata: Metadata = { title: "Entrar" };

export default function Entrar() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center bg-muted/60 px-4 py-12">
      <Marca />
      <div className="mt-6 w-full max-w-sm rounded-2xl border bg-card p-6 shadow-sm sm:p-8">
        <h1 className="text-2xl font-semibold">Panel del equipo</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Agenda, citas, servicios y horarios.
        </p>
        <Suspense>
          <FormularioEntrar />
        </Suspense>
      </div>
      <Link
        href="/"
        className="mt-6 inline-flex min-h-11 items-center text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
      >
        Volver a la web
      </Link>
    </main>
  );
}
