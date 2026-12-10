"use client";

import { ArrowLeft, Clock, Users } from "lucide-react";
import Image from "next/image";
import { use, useEffect, useRef, useState } from "react";
import type { CitaPublica, Horario, Profesional, Servicio } from "@/lib/api";
import { duracion, precioCorto } from "@/lib/formato";
import { Confirmacion } from "./confirmacion";
import { ElegirHorario } from "./elegir-horario";
import { FormularioDatos } from "./formulario-datos";
import { Opcion } from "./opcion";

export const CUALQUIERA = "cualquiera";

const PASOS = ["Servicio", "Profesional", "Día y hora", "Tus datos"] as const;
const TITULOS = [
  "¿Qué te hacemos?",
  "¿Con quién?",
  "¿Cuándo vienes?",
  "Tus datos para confirmar",
];

export interface Eleccion {
  servicio: Servicio;
  /** El elegido, o null si es "cualquiera". */
  profesional: Profesional | null;
  fecha: string;
  horario: Horario;
}

export function FlujoReserva({
  servicios,
  profesionales,
  parametros,
}: {
  servicios: Servicio[];
  profesionales: Profesional[];
  /** ?servicio= y ?profesional= de la dirección. */
  parametros: Promise<Record<string, string | string[] | undefined>>;
}) {
  // Desde la portada se puede llegar con el servicio o el barbero ya elegidos.
  const params = use(parametros);
  const servicioInicial = servicios.find((s) => s.id === params.servicio);
  const profesionalInicial = profesionales.find(
    (p) => p.id === params.profesional,
  );

  const [servicioId, setServicioId] = useState(servicioInicial?.id ?? null);
  const [profesionalId, setProfesionalId] = useState<string | null>(
    profesionalInicial?.id ?? null,
  );
  const [paso, setPaso] = useState(
    !servicioInicial ? 0 : !profesionalInicial ? 1 : 2,
  );
  const [fecha, setFecha] = useState<string | null>(null);
  const [horario, setHorario] = useState<Horario | null>(null);
  const [cita, setCita] = useState<{
    datos: CitaPublica;
    correo: string;
  } | null>(null);
  // Aviso cuando el horario elegido se ocupó mientras se llenaban los datos.
  const [aviso, setAviso] = useState<string | null>(null);
  const [recargas, setRecargas] = useState(0);

  const servicio = servicios.find((s) => s.id === servicioId) ?? null;
  const profesional = profesionales.find((p) => p.id === profesionalId) ?? null;

  // Al cambiar de paso, el foco va al título: así lo anuncia el lector de pantalla.
  const titulo = useRef<HTMLHeadingElement>(null);
  const primeraVez = useRef(true);
  useEffect(() => {
    if (primeraVez.current) {
      primeraVez.current = false;
      return;
    }
    titulo.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [paso, cita]);

  if (cita) return <Confirmacion cita={cita.datos} correo={cita.correo} />;

  const irA = (destino: number) => {
    setAviso(null);
    setPaso(destino);
  };

  return (
    <div>
      {/* Progreso */}
      <div className="flex items-center gap-3">
        {paso > 0 ? (
          <button
            type="button"
            onClick={() => irA(paso - 1)}
            className="-ml-2 inline-flex size-11 items-center justify-center rounded-lg hover:bg-muted"
          >
            <ArrowLeft aria-hidden="true" className="size-5" />
            <span className="sr-only">Volver al paso anterior</span>
          </button>
        ) : null}
        <p className="text-sm text-muted-foreground">
          Paso {paso + 1} de {PASOS.length} ·{" "}
          <span className="font-medium text-foreground">{PASOS[paso]}</span>
        </p>
      </div>
      <div className="mt-3 grid grid-cols-4 gap-1.5" aria-hidden="true">
        {PASOS.map((nombre, i) => (
          <div
            key={nombre}
            className={`h-1.5 rounded-full transition-colors ${i <= paso ? "bg-primary" : "bg-border"}`}
          />
        ))}
      </div>

      <h1
        ref={titulo}
        tabIndex={-1}
        className="mt-6 text-3xl font-semibold outline-none sm:text-4xl"
      >
        {TITULOS[paso]}
      </h1>
      {/* Lo ya elegido, por si se llegó con el servicio o el barbero marcados. */}
      {servicio && (paso === 1 || paso === 2) && (
        <p className="mt-2 text-muted-foreground">
          {servicio.name} · {duracion(servicio.durationMinutes)} ·{" "}
          {precioCorto(servicio.priceCents)}
          {paso === 2 &&
            ` · ${profesional ? `con ${profesional.name}` : "con quien esté libre"}`}
        </p>
      )}

      <div className="mt-6">
        {paso === 0 && (
          <ul className="grid gap-3">
            {servicios.map((s) => (
              <li key={s.id}>
                <Opcion
                  elegida={s.id === servicioId}
                  onClick={() => {
                    setServicioId(s.id);
                    setHorario(null);
                    irA(profesionalId ? 2 : 1);
                  }}
                >
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="text-lg font-semibold">{s.name}</span>
                    <span className="font-semibold text-primary tabular-nums">
                      {precioCorto(s.priceCents)}
                    </span>
                  </span>
                  {s.description && (
                    <span className="mt-1 block text-sm text-muted-foreground">
                      {s.description}
                    </span>
                  )}
                  <span className="mt-2 inline-flex items-center gap-1.5 text-sm text-muted-foreground">
                    <Clock aria-hidden="true" className="size-4" />
                    {duracion(s.durationMinutes)}
                  </span>
                </Opcion>
              </li>
            ))}
          </ul>
        )}

        {paso === 1 && (
          <ul className="grid gap-3">
            <li>
              <Opcion
                elegida={profesionalId === CUALQUIERA}
                onClick={() => {
                  setProfesionalId(CUALQUIERA);
                  setHorario(null);
                  irA(2);
                }}
              >
                <span className="flex items-center gap-4">
                  <span className="grid size-14 shrink-0 place-items-center rounded-full bg-secondary text-secondary-foreground">
                    <Users aria-hidden="true" className="size-6" />
                  </span>
                  <span>
                    <span className="block text-lg font-semibold">
                      Cualquiera disponible
                    </span>
                    <span className="block text-sm text-muted-foreground">
                      Te mostramos todos los horarios libres.
                    </span>
                  </span>
                </span>
              </Opcion>
            </li>
            {profesionales.map((p) => (
              <li key={p.id}>
                <Opcion
                  elegida={p.id === profesionalId}
                  onClick={() => {
                    setProfesionalId(p.id);
                    setHorario(null);
                    irA(2);
                  }}
                >
                  <span className="flex items-center gap-4">
                    <span className="relative size-14 shrink-0 overflow-hidden rounded-full bg-secondary">
                      {p.photoUrl && (
                        <Image
                          src={p.photoUrl}
                          // Fotos de otros sitios se muestran tal cual, sin optimizar.
                          unoptimized={!p.photoUrl.startsWith("/")}
                          alt=""
                          fill
                          sizes="56px"
                          className="object-cover object-[center_15%]"
                        />
                      )}
                    </span>
                    <span>
                      <span className="block text-lg font-semibold">
                        {p.name}
                      </span>
                      {p.bio && (
                        <span className="block text-sm text-muted-foreground">
                          {p.bio}
                        </span>
                      )}
                    </span>
                  </span>
                </Opcion>
              </li>
            ))}
          </ul>
        )}

        {paso === 2 && servicio && profesionalId && (
          <>
            {aviso && (
              <p
                role="alert"
                className="mb-4 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive"
              >
                {aviso}
              </p>
            )}
            <ElegirHorario
              key={`${servicio.id}|${profesionalId}|${recargas}`}
              servicio={servicio}
              profesionalId={
                profesionalId === CUALQUIERA ? null : profesionalId
              }
              fecha={fecha}
              horario={horario}
              onFecha={setFecha}
              onHorario={(elegido) => {
                setHorario(elegido);
                irA(3);
              }}
            />
          </>
        )}

        {paso === 3 && servicio && fecha && horario && (
          <FormularioDatos
            eleccion={{ servicio, profesional, fecha, horario }}
            onCambiar={irA}
            onReservada={(datos, correo) => setCita({ datos, correo })}
            onHorarioOcupado={(mensaje) => {
              setHorario(null);
              setAviso(mensaje);
              setRecargas((n) => n + 1);
              setPaso(2);
            }}
          />
        )}
      </div>
    </div>
  );
}
