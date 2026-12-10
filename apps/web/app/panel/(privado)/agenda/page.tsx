import type { Metadata } from "next";
import { io } from "next/cache";
import { Suspense } from "react";
import { ControlesAgenda } from "@/components/panel/agenda/controles";
import {
  type ColumnaAgenda,
  GrillaAgenda,
} from "@/components/panel/agenda/grilla";
import { NuevaCita } from "@/components/panel/agenda/nueva-cita";
import {
  Encabezado,
  EsqueletoPagina,
  PaginaPanel,
} from "@/components/panel/encabezado";
import {
  fechaEnPalabras,
  hoyEnLima,
  partesFecha,
  sumarDias,
} from "@/lib/formato";
import { apiPanel, usuarioActual } from "@/lib/panel/sesion";
import { diaSemana, enLima, esFechaValida, lunesDe } from "@/lib/panel/tiempo";
import type {
  CitaPanel,
  FichaProfesional,
  ProfesionalPanel,
  ServicioPanel,
} from "@/lib/panel/tipos";

export const metadata: Metadata = { title: "Agenda" };

export default function PaginaAgenda({
  searchParams,
}: PageProps<"/panel/agenda">) {
  return (
    <PaginaPanel>
      <Suspense
        fallback={
          <>
            <Encabezado titulo="Agenda" />
            <EsqueletoPagina />
          </>
        }
      >
        <ContenidoAgenda searchParams={searchParams} />
      </Suspense>
    </PaginaPanel>
  );
}

const texto = (valor: string | string[] | undefined) =>
  typeof valor === "string" ? valor : undefined;

async function ContenidoAgenda({
  searchParams,
}: {
  searchParams: PageProps<"/panel/agenda">["searchParams"];
}) {
  const params = await searchParams;
  // Lo que sigue usa la fecha y hora actuales: se calcula en cada visita.
  await io();
  const hoy = hoyEnLima();
  const fecha = esFechaValida(texto(params.fecha)) ? texto(params.fecha)! : hoy;
  const vista = texto(params.vista) === "semana" ? "semana" : "dia";

  const [usuario, todos, servicios] = await Promise.all([
    usuarioActual(),
    apiPanel<ProfesionalPanel[]>("/professionals"),
    apiPanel<ServicioPanel[]>("/services"),
  ]);
  const esAdmin = usuario.role === "ADMIN";

  if (!esAdmin && !usuario.professionalId) {
    return (
      <>
        <Encabezado titulo="Agenda" />
        <p className="mt-8 rounded-xl border bg-card p-6 text-muted-foreground">
          Tu usuario todavía no tiene una agenda asignada. Pídele a
          administración que te vincule con tu perfil del equipo.
        </p>
      </>
    );
  }

  // Un barbero ve solo lo suyo. La vista semanal es de una persona a la vez.
  const pedido = texto(params.profesional);
  let visibles = esAdmin
    ? todos.filter((p) => !pedido || p.id === pedido)
    : todos.filter((p) => p.id === usuario.professionalId);
  if (visibles.length === 0) visibles = todos;
  if (vista === "semana") visibles = visibles.slice(0, 1);
  const profesionalElegido =
    esAdmin && (pedido || vista === "semana") ? visibles[0]?.id : undefined;

  const dias =
    vista === "dia"
      ? [fecha]
      : Array.from({ length: 7 }, (_, i) => sumarDias(lunesDe(fecha), i));

  const consulta = new URLSearchParams({
    from: dias[0],
    to: dias[dias.length - 1],
    ...(visibles.length === 1 && { professionalId: visibles[0].id }),
  });
  const [fichas, citas] = await Promise.all([
    Promise.all(
      visibles.map((p) => apiPanel<FichaProfesional>(`/professionals/${p.id}`)),
    ),
    apiPanel<CitaPanel[]>(`/bookings?${consulta}`),
  ]);

  const columnas: ColumnaAgenda[] = (
    vista === "dia"
      ? fichas.map((ficha) => ({ ficha, dia: fecha }))
      : dias.map((dia) => ({ ficha: fichas[0], dia }))
  )
    .filter((c) => c.ficha)
    .map(({ ficha, dia }) => {
      const partes = partesFecha(dia);
      return {
        clave: `${ficha.id}|${dia}`,
        titulo: vista === "dia" ? ficha.name : `${partes.semana} ${partes.dia}`,
        foto: vista === "dia" ? ficha.photoUrl : null,
        esHoy: dia === hoy,
        fecha: dia,
        profesionalId: ficha.id,
        tramos: ficha.workingHours
          .filter((t) => t.dayOfWeek === diaSemana(dia))
          .map((t) => ({ desde: t.startMinute, hasta: t.endMinute })),
        libres: ficha.timeOff.flatMap((libre) => {
          const inicio = enLima(libre.startsAt);
          const fin = enLima(libre.endsAt);
          if (inicio.fecha > dia || fin.fecha < dia) return [];
          const desde = inicio.fecha < dia ? 0 : inicio.minuto;
          const hasta = fin.fecha > dia ? 24 * 60 : fin.minuto;
          return hasta > desde
            ? [{ id: libre.id, desde, hasta, motivo: libre.reason }]
            : [];
        }),
        citas: citas.filter(
          (c) => c.professional.id === ficha.id && c.date === dia,
        ),
      };
    });

  const primerDia = partesFecha(dias[0]);
  const ultimoDia = partesFecha(dias[dias.length - 1]);
  const titulo =
    vista === "dia"
      ? fechaEnPalabras(fecha, hoy)
      : `semana del ${primerDia.dia} ${primerDia.mes} al ${ultimoDia.dia} ${ultimoDia.mes}${visibles[0] ? ` · ${visibles[0].name}` : ""}`;

  return (
    <>
      <Encabezado titulo="Agenda" descripcion={titulo}>
        <NuevaCita
          servicios={servicios}
          profesionales={esAdmin ? todos : visibles}
          fecha={fecha < hoy ? hoy : fecha}
          profesionalId={visibles.length === 1 ? visibles[0].id : undefined}
        />
      </Encabezado>
      <ControlesAgenda
        fecha={fecha}
        hoy={hoy}
        vista={vista}
        profesionalId={profesionalElegido}
        profesionales={esAdmin ? todos : []}
      />
      <GrillaAgenda
        key={`${vista}|${fecha}|${profesionalElegido ?? ""}`}
        columnas={columnas}
        vista={vista}
        citaInicial={texto(params.cita)}
        profesionales={esAdmin ? todos : visibles}
      />
    </>
  );
}
