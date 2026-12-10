import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BotonCancelar } from "@/components/reserva/boton-cancelar";
import { Button } from "@/components/ui/button";
import { type CitaPublica, ErrorApi, pedir } from "@/lib/api";
import { duracion, fechaEnPalabras, precio } from "@/lib/formato";
import { NEGOCIO } from "@/lib/negocio";

export const metadata: Metadata = {
  title: "Cancelar cita",
  // Cada enlace es privado: no debe aparecer en buscadores.
  robots: { index: false, follow: false },
};

export default function Cancelar({ params }: PageProps<"/cancelar/[token]">) {
  return (
    <div className="mx-auto w-full max-w-xl px-4 pt-10 pb-16 sm:px-6">
      <Suspense
        fallback={
          <div className="grid gap-4" aria-label="Cargando tu cita">
            <div className="h-10 w-2/3 animate-pulse rounded-lg bg-muted" />
            <div className="h-48 animate-pulse rounded-xl bg-muted" />
          </div>
        }
      >
        <DetalleCita params={params} />
      </Suspense>
    </div>
  );
}

async function DetalleCita({
  params,
}: {
  params: PageProps<"/cancelar/[token]">["params"];
}) {
  const { token } = await params;
  let cita: CitaPublica;
  try {
    cita = await pedir<CitaPublica>(
      `/bookings/cancel/${encodeURIComponent(token)}`,
      { cache: "no-store" },
    );
  } catch (error) {
    const noExiste =
      error instanceof ErrorApi &&
      (error.status === 404 || error.status === 400);
    return (
      <Mensaje
        titulo={
          noExiste ? "No encontramos esa cita" : "No pudimos cargar tu cita"
        }
        texto={
          noExiste
            ? "Revisa que el enlace sea el mismo del correo de confirmación."
            : "Inténtalo de nuevo en un momento."
        }
      />
    );
  }

  const pasada = new Date(cita.startsAt) <= new Date();
  const cancelable = cita.status === "CONFIRMED" && !pasada;

  return (
    <div>
      <h1 className="text-3xl font-semibold sm:text-4xl">
        {cita.status === "CANCELLED"
          ? "Esta cita ya está cancelada"
          : cancelable
            ? "¿Cancelar tu cita?"
            : "Esta cita ya pasó"}
      </h1>
      <p className="mt-3 text-muted-foreground">
        {cancelable
          ? `Hola, ${cita.clientName.split(" ")[0]}. Si cancelas, el horario queda libre para otra persona.`
          : "Si quieres venir otro día, reserva una nueva cita."}
      </p>

      <dl className="mt-6 divide-y rounded-xl border bg-card">
        {[
          ["Servicio", cita.service.name],
          ["Con", cita.professional.name],
          ["Cuándo", `${fechaEnPalabras(cita.date)}, ${cita.time}`],
          [
            "Precio",
            `${precio(cita.service.priceCents)} · ${duracion(cita.service.durationMinutes)}`,
          ],
        ].map(([etiqueta, valor]) => (
          <div key={etiqueta} className="flex gap-3 px-4 py-3">
            <dt className="w-20 shrink-0 text-sm text-muted-foreground">
              {etiqueta}
            </dt>
            <dd className="font-medium first-letter:uppercase">{valor}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-6">
        {cancelable ? (
          <BotonCancelar token={token} />
        ) : (
          <Button asChild size="lg" className="w-full sm:w-auto">
            <Link href="/reservar">Reservar otra cita</Link>
          </Button>
        )}
      </div>
    </div>
  );
}

function Mensaje({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <div>
      <h1 className="text-3xl font-semibold">{titulo}</h1>
      <p className="mt-3 text-muted-foreground">
        {texto} Si necesitas ayuda, escríbenos por{" "}
        <a
          href={`https://wa.me/${NEGOCIO.whatsapp}`}
          className="font-semibold text-primary underline-offset-4 hover:underline"
        >
          WhatsApp
        </a>
        .
      </p>
      <Button asChild size="lg" className="mt-6">
        <Link href="/reservar">Reservar una cita</Link>
      </Button>
    </div>
  );
}
