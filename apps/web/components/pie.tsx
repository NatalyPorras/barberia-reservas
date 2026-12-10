import Link from "next/link";
import { NEGOCIO } from "@/lib/negocio";

export function Pie() {
  return (
    <footer className="bg-tinta text-tinta-foreground">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:grid-cols-3 sm:px-6">
        <div>
          <p className="font-heading text-xl font-semibold">{NEGOCIO.nombre}</p>
          <p className="mt-2 text-sm text-tinta-foreground/70">
            {NEGOCIO.lema}
          </p>
        </div>
        <div className="text-sm">
          <p className="font-semibold">Visítanos</p>
          <p className="mt-2 text-tinta-foreground/80">{NEGOCIO.direccion}</p>
          <p className="text-tinta-foreground/80">
            <a
              href={`https://wa.me/${NEGOCIO.whatsapp}`}
              className="inline-flex min-h-11 items-center underline-offset-4 hover:underline"
            >
              WhatsApp {NEGOCIO.telefono}
            </a>
          </p>
        </div>
        <div className="text-sm">
          <p className="font-semibold">Horario</p>
          <dl className="mt-2 space-y-1 text-tinta-foreground/80">
            {NEGOCIO.horario.map((h) => (
              <div key={h.dias} className="flex justify-between gap-4">
                <dt>{h.dias}</dt>
                <dd>{h.horas}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
      <div className="border-t border-tinta-foreground/10">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-tinta-foreground/60 sm:px-6">
          <p>
            Negocio ficticio, hecho como proyecto de portafolio. Fotos de
            Pexels.
          </p>
          <Link
            href="/panel"
            className="inline-flex min-h-11 items-center underline-offset-4 hover:underline"
          >
            Acceso del equipo
          </Link>
        </div>
      </div>
    </footer>
  );
}
