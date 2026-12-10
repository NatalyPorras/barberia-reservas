import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import {
  Encabezado,
  EsqueletoPagina,
  PaginaPanel,
} from "@/components/panel/encabezado";
import { DiasLibres } from "@/components/panel/equipo/dias-libres";
import { EditorHorario } from "@/components/panel/equipo/horario";
import {
  BorrarProfesional,
  FormularioProfesional,
} from "@/components/panel/equipo/perfil";
import { ErrorApi } from "@/lib/api";
import { apiPanel, usuarioActual } from "@/lib/panel/sesion";
import type { FichaProfesional } from "@/lib/panel/tipos";

export const metadata: Metadata = { title: "Horario y días libres" };

export default function PaginaProfesional({
  params,
}: PageProps<"/panel/equipo/[id]">) {
  return (
    <PaginaPanel>
      <Suspense
        fallback={
          <>
            <Encabezado titulo="Horario y días libres" />
            <EsqueletoPagina />
          </>
        }
      >
        <ContenidoProfesional params={params} />
      </Suspense>
    </PaginaPanel>
  );
}

async function ContenidoProfesional({
  params,
}: {
  params: PageProps<"/panel/equipo/[id]">["params"];
}) {
  const { id } = await params;
  const usuario = await usuarioActual();
  const esAdmin = usuario.role === "ADMIN";
  // Un barbero solo ve su propia ficha.
  if (!esAdmin && usuario.professionalId !== id) redirect("/panel");

  let ficha: FichaProfesional;
  try {
    ficha = await apiPanel<FichaProfesional>(`/professionals/${id}`);
  } catch (error) {
    if (
      error instanceof ErrorApi &&
      (error.status === 404 || error.status === 400)
    ) {
      redirect("/panel/equipo");
    }
    throw error;
  }

  return (
    <>
      {esAdmin && (
        <Link
          href="/panel/equipo"
          className="mb-4 -ml-2 inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Equipo
        </Link>
      )}
      <div className="flex flex-wrap items-center gap-4">
        <span className="relative size-16 shrink-0 overflow-hidden rounded-full bg-secondary">
          {ficha.photoUrl && (
            <Image
              src={ficha.photoUrl}
              // Fotos de otros sitios se muestran tal cual, sin optimizar.
              unoptimized={!ficha.photoUrl.startsWith("/")}
              alt=""
              fill
              sizes="64px"
              className="object-cover object-[center_15%]"
            />
          )}
        </span>
        <div className="min-w-0 flex-1">
          <Encabezado
            titulo={esAdmin ? ficha.name : "Mi horario"}
            descripcion={
              esAdmin
                ? ficha.user
                  ? `Entra al panel como ${ficha.user.email}`
                  : "No tiene usuario para entrar al panel"
                : "Tu horario semanal y tus días libres"
            }
          >
            {esAdmin && (
              <>
                <FormularioProfesional profesional={ficha} />
                <BorrarProfesional profesional={ficha} />
              </>
            )}
          </Encabezado>
        </div>
      </div>
      {!ficha.active && (
        <p className="mt-4 rounded-lg border bg-muted/60 px-4 py-3 text-sm text-muted-foreground">
          Este perfil está inactivo: no aparece en la web ni recibe reservas.
        </p>
      )}

      <div className="mt-8 grid gap-6 lg:grid-cols-5">
        <section className="rounded-xl border bg-card p-5 lg:col-span-3">
          <h2 className="font-sans text-base font-semibold">
            Horario de atención
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {esAdmin
              ? "Solo se pueden reservar horarios dentro de estos tramos."
              : "Si necesitas cambiarlo, pídeselo a administración."}
          </p>
          <EditorHorario
            key={ficha.workingHours.map((t) => t.id).join()}
            professionalId={ficha.id}
            tramos={ficha.workingHours}
            editable={esAdmin}
          />
        </section>
        <section className="rounded-xl border bg-card p-5 lg:col-span-2">
          <h2 className="font-sans text-base font-semibold">Días libres</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Vacaciones, permisos o capacitaciones. En esos días no se reciben
            reservas.
          </p>
          <DiasLibres professionalId={ficha.id} dias={ficha.timeOff} />
        </section>
      </div>
    </>
  );
}
