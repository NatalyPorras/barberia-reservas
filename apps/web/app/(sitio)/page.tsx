import { ArrowRight, Clock, MapPin, MessageCircle } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { obtenerCatalogo } from "@/lib/catalogo";
import { duracion, precioCorto } from "@/lib/formato";
import { OPEN_GRAPH } from "@/lib/metadatos";
import { NEGOCIO, URL_SITIO } from "@/lib/negocio";
import fotoLocal from "@/public/fotos/local.jpg";
import fotoPortada from "@/public/fotos/portada.jpg";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
  openGraph: { ...OPEN_GRAPH, url: "/" },
};

export default async function Inicio() {
  const catalogo = await obtenerCatalogo();

  // Ficha de negocio para buscadores (Google muestra horario y dirección).
  const datosEstructurados = {
    "@context": "https://schema.org",
    "@type": "BarberShop",
    name: NEGOCIO.nombre,
    description: NEGOCIO.descripcion,
    url: URL_SITIO,
    image: `${URL_SITIO}/fotos/portada.jpg`,
    telephone: `+${NEGOCIO.whatsapp}`,
    priceRange: "S/ 25 – S/ 55",
    address: {
      "@type": "PostalAddress",
      streetAddress: "Jr. Colina 108",
      addressLocality: NEGOCIO.distrito,
      addressRegion: NEGOCIO.ciudad,
      addressCountry: "PE",
    },
    openingHoursSpecification: [
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
        opens: "10:00",
        closes: "20:00",
      },
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: "Saturday",
        opens: "09:00",
        closes: "18:00",
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(datosEstructurados) }}
      />

      {/* Portada */}
      <section className="relative isolate overflow-hidden bg-tinta text-tinta-foreground">
        <Image
          src={fotoPortada}
          alt="Un barbero de Filo atiende a un cliente frente a la pared de ladrillo del local"
          fill
          priority
          sizes="100vw"
          placeholder="blur"
          className="-z-10 object-cover object-[70%_center] opacity-55"
        />
        <div className="absolute inset-0 -z-10 bg-linear-to-t from-tinta via-tinta/70 to-tinta/20 sm:bg-linear-to-r" />
        <div className="mx-auto flex min-h-[78svh] max-w-6xl flex-col justify-end px-4 pt-32 pb-12 sm:min-h-[70svh] sm:justify-center sm:px-6 sm:pb-20">
          <p className="text-sm font-semibold tracking-[0.2em] text-primary-foreground/80 uppercase">
            {NEGOCIO.distrito} · {NEGOCIO.ciudad}
          </p>
          <h1 className="mt-3 max-w-xl text-5xl leading-[1.05] font-semibold sm:text-6xl">
            Cortes con oficio, sin esperas.
          </h1>
          <p className="mt-5 max-w-md text-lg text-tinta-foreground/85">
            Elige tu servicio, tu barbero y la hora que te acomoda. Reservas en
            menos de un minuto, desde el celular.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Button asChild size="lg">
              <Link href="/reservar">
                Reservar cita
                <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="border-tinta-foreground/30 bg-transparent text-tinta-foreground hover:bg-tinta-foreground/10 hover:text-tinta-foreground"
            >
              <Link href="#servicios">Ver servicios y precios</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Servicios */}
      <section
        id="servicios"
        className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24"
      >
        <Encabezado
          antetitulo="Servicios"
          titulo="Lo que hacemos, a precio claro"
          texto="Pagas en el local, en efectivo, tarjeta o Yape."
        />
        {catalogo ? (
          <ul className="mt-10 grid gap-4 sm:grid-cols-2">
            {catalogo.servicios.map((servicio) => (
              <li key={servicio.id}>
                <Link
                  href={`/reservar?servicio=${servicio.id}`}
                  className="group flex h-full flex-col rounded-xl border bg-card p-5 transition-colors hover:border-primary/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none sm:p-6"
                >
                  <span className="flex items-baseline justify-between gap-4">
                    <span className="font-heading text-xl font-semibold">
                      {servicio.name}
                    </span>
                    <span className="text-xl font-semibold text-primary tabular-nums">
                      {precioCorto(servicio.priceCents)}
                    </span>
                  </span>
                  {servicio.description && (
                    <span className="mt-2 text-muted-foreground">
                      {servicio.description}
                    </span>
                  )}
                  <span className="mt-4 flex items-center justify-between text-sm">
                    <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                      <Clock aria-hidden="true" className="size-4" />
                      {duracion(servicio.durationMinutes)}
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-primary">
                      Reservar
                      <ArrowRight
                        aria-hidden="true"
                        className="size-4 transition-transform group-hover:translate-x-0.5"
                      />
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <SinConexion />
        )}
      </section>

      {/* Equipo */}
      <section id="equipo" className="border-y bg-muted/60">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
          <Encabezado
            antetitulo="Equipo"
            titulo="Las manos detrás de cada corte"
            texto="Reserva con quien prefieras o deja que te toque quien tenga el primer espacio libre."
          />
          {catalogo ? (
            <ul className="mt-10 grid gap-6 sm:grid-cols-3">
              {catalogo.profesionales.map((persona) => (
                <li
                  key={persona.id}
                  className="flex flex-col overflow-hidden rounded-xl border bg-card"
                >
                  <div className="relative aspect-4/3 bg-secondary sm:aspect-4/5">
                    {persona.photoUrl && (
                      <Image
                        src={persona.photoUrl}
                        // Fotos de otros sitios se muestran tal cual, sin optimizar.
                        unoptimized={!persona.photoUrl.startsWith("/")}
                        alt={`Retrato de ${persona.name}`}
                        fill
                        sizes="(min-width: 640px) 33vw, 100vw"
                        className="object-cover object-[center_20%]"
                      />
                    )}
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <h3 className="text-xl font-semibold">{persona.name}</h3>
                    {persona.bio && (
                      <p className="mt-1.5 flex-1 text-muted-foreground">
                        {persona.bio}
                      </p>
                    )}
                    <Button asChild variant="outline" className="mt-4">
                      <Link href={`/reservar?profesional=${persona.id}`}>
                        Reservar con {persona.name.split(" ")[0]}
                      </Link>
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <SinConexion />
          )}
        </div>
      </section>

      {/* Visítanos */}
      <section
        id="visitanos"
        className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 sm:px-6 sm:py-24 md:grid-cols-2"
      >
        <div className="relative aspect-4/3 overflow-hidden rounded-xl">
          <Image
            src={fotoLocal}
            alt="Sillones de barbero verdes y piso a cuadros en el local de Filo"
            fill
            sizes="(min-width: 768px) 50vw, 100vw"
            placeholder="blur"
            className="object-cover"
          />
        </div>
        <div>
          <Encabezado
            antetitulo="Visítanos"
            titulo="Un local de barrio, con café de cortesía"
          />
          <p className="mt-6 flex items-start gap-3 text-lg">
            <MapPin
              aria-hidden="true"
              className="mt-1 size-5 shrink-0 text-primary"
            />
            {NEGOCIO.direccion}
          </p>
          <dl className="mt-6 max-w-sm divide-y rounded-xl border bg-card">
            {NEGOCIO.horario.map((h) => (
              <div
                key={h.dias}
                className="flex justify-between gap-4 px-4 py-3"
              >
                <dt className="text-muted-foreground">{h.dias}</dt>
                <dd className="font-semibold tabular-nums">{h.horas}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Button asChild variant="outline">
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(NEGOCIO.direccion)}`}
                target="_blank"
                rel="noreferrer"
              >
                <MapPin aria-hidden="true" />
                Cómo llegar
              </a>
            </Button>
            <Button asChild variant="outline">
              <a
                href={`https://wa.me/${NEGOCIO.whatsapp}`}
                target="_blank"
                rel="noreferrer"
              >
                <MessageCircle aria-hidden="true" />
                Escríbenos por WhatsApp
              </a>
            </Button>
          </div>
        </div>
      </section>

      {/* Llamado final */}
      <section className="bg-primary text-primary-foreground">
        <div className="mx-auto flex max-w-6xl flex-col items-start gap-6 px-4 py-14 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <h2 className="text-3xl font-semibold">¿Te toca corte?</h2>
            <p className="mt-2 text-primary-foreground/95">
              Mira los horarios libres de hoy y de los próximos días.
            </p>
          </div>
          <Button
            asChild
            size="lg"
            className="bg-primary-foreground text-primary hover:bg-primary-foreground/90"
          >
            <Link href="/reservar">
              Reservar ahora
              <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </section>
    </>
  );
}

function Encabezado({
  antetitulo,
  titulo,
  texto,
}: {
  antetitulo: string;
  titulo: string;
  texto?: string;
}) {
  return (
    <div className="max-w-2xl">
      <p className="text-sm font-semibold tracking-[0.2em] text-primary uppercase">
        {antetitulo}
      </p>
      <h2 className="mt-2 text-3xl font-semibold sm:text-4xl">{titulo}</h2>
      {texto && <p className="mt-3 text-lg text-muted-foreground">{texto}</p>}
    </div>
  );
}

function SinConexion() {
  return (
    <p className="mt-10 rounded-xl border bg-card p-6 text-muted-foreground">
      Ahora mismo no podemos mostrar esta información. Escríbenos por{" "}
      <a
        href={`https://wa.me/${NEGOCIO.whatsapp}`}
        className="font-semibold text-primary underline-offset-4 hover:underline"
      >
        WhatsApp
      </a>{" "}
      y te ayudamos a reservar.
    </p>
  );
}
