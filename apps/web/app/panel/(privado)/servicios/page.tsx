import type { Metadata } from "next";
import { Suspense } from "react";
import {
  Encabezado,
  EsqueletoPagina,
  PaginaPanel,
} from "@/components/panel/encabezado";
import {
  FormularioServicio,
  ListaServicios,
} from "@/components/panel/servicios";
import { apiPanel, exigirAdmin } from "@/lib/panel/sesion";
import type { ServicioPanel } from "@/lib/panel/tipos";

export const metadata: Metadata = { title: "Servicios" };

export default function PaginaServicios() {
  return (
    <PaginaPanel>
      <Suspense
        fallback={
          <>
            <Encabezado titulo="Servicios" />
            <EsqueletoPagina />
          </>
        }
      >
        <ContenidoServicios />
      </Suspense>
    </PaginaPanel>
  );
}

async function ContenidoServicios() {
  await exigirAdmin();
  const servicios = await apiPanel<ServicioPanel[]>(
    "/services?includeInactive=true",
  );
  return (
    <>
      <Encabezado
        titulo="Servicios"
        descripcion="Lo que se puede reservar, con su duración y precio."
      >
        <FormularioServicio />
      </Encabezado>
      <ListaServicios servicios={servicios} />
    </>
  );
}
