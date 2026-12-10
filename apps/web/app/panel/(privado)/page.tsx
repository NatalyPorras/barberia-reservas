import {
  ArrowRight,
  CalendarCheck,
  Scissors,
  UserX,
  Wallet,
} from "lucide-react";
import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { Suspense } from "react";
import {
  Encabezado,
  EsqueletoPagina,
  PaginaPanel,
} from "@/components/panel/encabezado";
import { Button } from "@/components/ui/button";
import { fechaEnPalabras, partesFecha, precioCorto } from "@/lib/formato";
import { apiPanel, usuarioActual } from "@/lib/panel/sesion";
import type { Resumen } from "@/lib/panel/tipos";

export const metadata: Metadata = { title: "Resumen" };

export default function PaginaResumen() {
  return (
    <PaginaPanel>
      <Suspense
        fallback={
          <>
            <Encabezado titulo="Resumen" />
            <EsqueletoPagina />
          </>
        }
      >
        <ContenidoResumen />
      </Suspense>
    </PaginaPanel>
  );
}

async function ContenidoResumen() {
  // Lo que sigue usa la fecha y hora actuales: se calcula en cada visita.
  await io();
  const [usuario, resumen] = await Promise.all([
    usuarioActual(),
    apiPanel<Resumen>("/dashboard/summary"),
  ]);
  const { today: hoy, week: semana } = resumen;
  const desde = partesFecha(semana.from);
  const hasta = partesFecha(semana.to);
  const rangoSemana =
    desde.mes === hasta.mes
      ? `${desde.dia} al ${hasta.dia} de ${hasta.mes}`
      : `${desde.dia} de ${desde.mes} al ${hasta.dia} de ${hasta.mes}`;
  const esAdmin = usuario.role === "ADMIN";

  return (
    <>
      <Encabezado
        titulo={`Hola, ${usuario.name.split(" ")[0]}`}
        descripcion={fechaEnPalabras(resumen.date)}
      >
        <Button asChild>
          <Link href="/panel/agenda">
            Ver agenda de hoy
            <ArrowRight aria-hidden="true" />
          </Link>
        </Button>
      </Encabezado>

      <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Indicador
          icono={<CalendarCheck aria-hidden="true" />}
          titulo="Citas de hoy"
          valor={String(hoy.bookings)}
          detalle={`${hoy.confirmed} por atender · ${hoy.done} atendidas${hoy.noShow ? ` · ${hoy.noShow} no vinieron` : ""}`}
        />
        <Indicador
          icono={<Wallet aria-hidden="true" />}
          titulo="Ingreso estimado de la semana"
          valor={precioCorto(semana.estimatedIncomeCents)}
          detalle={`${precioCorto(semana.earnedIncomeCents)} ya atendidos · semana del ${rangoSemana}`}
        />
        <Indicador
          icono={<Scissors aria-hidden="true" />}
          titulo="Servicio más pedido"
          valor={resumen.topService?.name ?? "Sin citas aún"}
          detalle={
            resumen.topService
              ? `${resumen.topService.bookings} citas esta semana`
              : "Aparece cuando haya citas esta semana"
          }
          texto
        />
        <Indicador
          icono={<UserX aria-hidden="true" />}
          titulo="No vinieron esta semana"
          valor={String(semana.noShows)}
          detalle={`De ${semana.bookings} citas de la semana`}
        />
      </ul>

      <div className="mt-8 grid gap-6 lg:grid-cols-5">
        <section className="rounded-xl border bg-card lg:col-span-3">
          <div className="flex items-center justify-between gap-4 border-b px-5 py-4">
            <h2 className="font-sans text-base font-semibold">
              Lo que sigue hoy
            </h2>
            <Link
              href="/panel/agenda"
              className="text-sm font-semibold text-primary underline-offset-4 hover:underline"
            >
              Ver agenda
            </Link>
          </div>
          {hoy.next.length === 0 ? (
            <p className="px-5 py-8 text-center text-muted-foreground">
              No quedan citas por atender hoy.
            </p>
          ) : (
            <ul className="divide-y">
              {hoy.next.map((cita) => (
                <li key={cita.id}>
                  <Link
                    href={`/panel/agenda?cita=${cita.id}`}
                    className="flex items-center gap-4 px-5 py-3 transition-colors hover:bg-muted/60"
                  >
                    <span className="w-14 shrink-0 text-lg font-semibold tabular-nums">
                      {cita.time}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">
                        {cita.clientName}
                      </span>
                      <span className="block truncate text-sm text-muted-foreground">
                        {cita.service}
                        {esAdmin && ` · ${cita.professional}`}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border bg-card lg:col-span-2">
          <h2 className="border-b px-5 py-4 font-sans text-base font-semibold">
            {esAdmin ? "Por profesional esta semana" : "Tu semana"}
          </h2>
          <table className="w-full text-sm">
            <thead className="text-left text-muted-foreground">
              <tr>
                <th scope="col" className="px-5 py-2 font-medium">
                  Profesional
                </th>
                <th scope="col" className="px-2 py-2 text-right font-medium">
                  Citas
                </th>
                <th scope="col" className="px-5 py-2 text-right font-medium">
                  Estimado
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {resumen.byProfessional.map((p) => (
                <tr key={p.id}>
                  <th scope="row" className="px-5 py-3 text-left font-medium">
                    {p.name}
                  </th>
                  <td className="px-2 py-3 text-right tabular-nums">
                    {p.bookings}
                  </td>
                  <td className="px-5 py-3 text-right font-semibold tabular-nums">
                    {precioCorto(p.estimatedIncomeCents)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="border-t px-5 py-3 text-xs text-muted-foreground">
            El estimado suma las citas confirmadas y atendidas; no cuenta las
            canceladas ni las de quienes no vinieron.
          </p>
        </section>
      </div>
    </>
  );
}

function Indicador({
  icono,
  titulo,
  valor,
  detalle,
  texto = false,
}: {
  icono: React.ReactNode;
  titulo: string;
  valor: string;
  detalle: string;
  /** El valor es un nombre, no un número. */
  texto?: boolean;
}) {
  return (
    <li className="rounded-xl border bg-card p-5">
      <p className="flex items-center gap-2 text-sm font-medium text-muted-foreground [&_svg]:size-4 [&_svg]:text-primary">
        {icono}
        {titulo}
      </p>
      <p
        className={
          texto
            ? "mt-3 font-heading text-2xl leading-tight font-semibold"
            : "mt-2 font-heading text-4xl font-semibold tabular-nums"
        }
      >
        {valor}
      </p>
      <p className="mt-2 text-sm text-muted-foreground">{detalle}</p>
    </li>
  );
}
