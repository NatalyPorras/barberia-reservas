import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import {
  Encabezado,
  EsqueletoPagina,
  PaginaPanel,
} from "@/components/panel/encabezado";
import { FormularioProfesional } from "@/components/panel/equipo/perfil";
import { apiPanel, exigirAdmin } from "@/lib/panel/sesion";
import type { ProfesionalPanel } from "@/lib/panel/tipos";

export const metadata: Metadata = { title: "Equipo" };

export default function PaginaEquipo() {
  return (
    <PaginaPanel>
      <Suspense
        fallback={
          <>
            <Encabezado titulo="Equipo" />
            <EsqueletoPagina />
          </>
        }
      >
        <ContenidoEquipo />
      </Suspense>
    </PaginaPanel>
  );
}

async function ContenidoEquipo() {
  await exigirAdmin();
  const equipo = await apiPanel<ProfesionalPanel[]>(
    "/professionals?includeInactive=true",
  );
  return (
    <>
      <Encabezado
        titulo="Equipo"
        descripcion="Perfiles que se ven en la web, horarios de atención y días libres."
      >
        <FormularioProfesional />
      </Encabezado>
      <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {equipo.map((p) => (
          <li key={p.id}>
            <Link
              href={`/panel/equipo/${p.id}`}
              className="flex h-full items-center gap-4 rounded-xl border bg-card p-4 transition-colors hover:border-primary/50"
            >
              <span className="relative size-16 shrink-0 overflow-hidden rounded-full bg-secondary">
                {p.photoUrl && (
                  <Image
                    src={p.photoUrl}
                    // Fotos de otros sitios se muestran tal cual, sin optimizar.
                    unoptimized={!p.photoUrl.startsWith("/")}
                    alt=""
                    fill
                    sizes="64px"
                    className="object-cover object-[center_15%]"
                  />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2 font-semibold">
                  {p.name}
                  {!p.active && (
                    <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                      Inactivo
                    </span>
                  )}
                </span>
                {p.bio && (
                  <span className="mt-0.5 line-clamp-2 block text-sm text-muted-foreground">
                    {p.bio}
                  </span>
                )}
                <span className="mt-1 block text-sm font-medium text-primary">
                  Horario y días libres
                </span>
              </span>
              <ChevronRight
                aria-hidden="true"
                className="size-5 shrink-0 text-muted-foreground"
              />
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
