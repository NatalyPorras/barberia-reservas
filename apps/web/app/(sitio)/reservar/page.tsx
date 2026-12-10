import type { Metadata } from "next";
import { Suspense } from "react";
import { FlujoReserva } from "@/components/reserva/flujo-reserva";
import { obtenerCatalogo } from "@/lib/catalogo";
import { OPEN_GRAPH } from "@/lib/metadatos";
import { NEGOCIO } from "@/lib/negocio";

export const metadata: Metadata = {
  title: "Reservar cita",
  description:
    "Elige servicio, barbero y horario en Barbería Filo. Ves solo los horarios libres y confirmas en menos de un minuto.",
  alternates: { canonical: "/reservar" },
  openGraph: { ...OPEN_GRAPH, url: "/reservar" },
};

export default async function Reservar({
  searchParams,
}: PageProps<"/reservar">) {
  const catalogo = await obtenerCatalogo();

  return (
    <div className="mx-auto w-full max-w-2xl px-4 pt-6 pb-16 sm:px-6 sm:pt-10">
      {catalogo ? (
        // El flujo lee ?servicio= y ?profesional= de la dirección.
        <Suspense fallback={<p className="text-muted-foreground">Cargando…</p>}>
          <FlujoReserva
            servicios={catalogo.servicios}
            profesionales={catalogo.profesionales}
            parametros={searchParams}
          />
        </Suspense>
      ) : (
        <div className="rounded-xl border bg-card p-6">
          <h1 className="text-2xl font-semibold">
            Las reservas en línea no están disponibles ahora
          </h1>
          <p className="mt-2 text-muted-foreground">
            Escríbenos por{" "}
            <a
              href={`https://wa.me/${NEGOCIO.whatsapp}`}
              className="font-semibold text-primary underline-offset-4 hover:underline"
            >
              WhatsApp al {NEGOCIO.telefono}
            </a>{" "}
            y te reservamos al toque.
          </p>
        </div>
      )}
    </div>
  );
}
