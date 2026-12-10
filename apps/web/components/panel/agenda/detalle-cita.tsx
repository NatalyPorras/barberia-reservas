"use client";

import { cn } from "cn";
import {
  CalendarClock,
  Check,
  LoaderCircle,
  Mail,
  MessageCircle,
  Phone,
  RotateCcw,
  UserX,
  X,
} from "lucide-react";
import { useState, useTransition } from "react";
import { cambiarEstado } from "@/app/panel/acciones";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { duracion, fechaEnPalabras, precio } from "@/lib/formato";
import { ESTADOS } from "@/lib/panel/estados";
import type {
  CitaPanel,
  EstadoCitaPanel,
  ProfesionalPanel,
} from "@/lib/panel/tipos";
import { avisar } from "../avisar";
import { MoverCita } from "./mover-cita";

/** 987 654 321 → 51987654321, para WhatsApp. */
function numeroWhatsapp(telefono: string) {
  const digitos = telefono.replace(/\D/g, "");
  return digitos.length === 9 ? `51${digitos}` : digitos;
}

const fechaHora = new Intl.DateTimeFormat("es-PE", {
  timeZone: "America/Lima",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

export function DetalleCita({
  cita,
  profesionales,
  onCerrar,
}: {
  cita: CitaPanel | null;
  profesionales: ProfesionalPanel[];
  onCerrar: () => void;
}) {
  const [moviendo, setMoviendo] = useState(false);
  const [pendiente, iniciar] = useTransition();

  const cambiar = (estado: EstadoCitaPanel) =>
    iniciar(async () => {
      if (!cita) return;
      avisar(await cambiarEstado(cita.id, estado));
    });

  const empezo = cita ? new Date(cita.startsAt) <= new Date() : false;

  return (
    <Sheet
      open={cita !== null}
      onOpenChange={(abierta) => {
        if (!abierta) {
          setMoviendo(false);
          onCerrar();
        }
      }}
    >
      <SheetContent className="w-full gap-0 overflow-y-auto sm:max-w-md">
        {cita && (
          <>
            <SheetHeader className="border-b">
              <span
                className={cn(
                  "w-fit rounded-full px-2.5 py-0.5 text-xs font-semibold",
                  ESTADOS[cita.status].insignia,
                )}
              >
                {ESTADOS[cita.status].etiqueta}
              </span>
              <SheetTitle className="font-heading text-2xl">
                {cita.clientName}
              </SheetTitle>
              <SheetDescription className="first-letter:uppercase">
                {fechaEnPalabras(cita.date)}, {cita.time} a {cita.endTime}
              </SheetDescription>
            </SheetHeader>

            <div className="grid gap-6 p-4">
              <dl className="grid grid-cols-[6rem_1fr] gap-x-3 gap-y-2 text-sm">
                <dt className="text-muted-foreground">Servicio</dt>
                <dd className="font-medium">
                  {cita.service.name} · {duracion(cita.service.durationMinutes)}
                </dd>
                <dt className="text-muted-foreground">Con</dt>
                <dd className="font-medium">{cita.professional.name}</dd>
                <dt className="text-muted-foreground">Precio</dt>
                <dd className="font-medium">
                  {precio(cita.service.priceCents)}
                </dd>
                <dt className="text-muted-foreground">Reservó</dt>
                <dd>{fechaHora.format(new Date(cita.createdAt))}</dd>
                {cita.cancelledAt && (
                  <>
                    <dt className="text-muted-foreground">Canceló</dt>
                    <dd>{fechaHora.format(new Date(cita.cancelledAt))}</dd>
                  </>
                )}
              </dl>

              <div className="grid gap-2">
                <p className="text-sm font-semibold">Contacto</p>
                <div className="grid grid-cols-2 gap-2">
                  <Button asChild variant="outline">
                    <a href={`tel:${cita.clientPhone.replace(/\s/g, "")}`}>
                      <Phone aria-hidden="true" />
                      Llamar
                    </a>
                  </Button>
                  <Button asChild variant="outline">
                    <a
                      href={`https://wa.me/${numeroWhatsapp(cita.clientPhone)}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <MessageCircle aria-hidden="true" />
                      WhatsApp
                    </a>
                  </Button>
                </div>
                <p className="text-sm text-muted-foreground">
                  {cita.clientPhone} ·{" "}
                  <a
                    href={`mailto:${cita.clientEmail}`}
                    className="inline-flex items-center gap-1 underline-offset-4 hover:text-foreground hover:underline"
                  >
                    <Mail aria-hidden="true" className="size-3.5" />
                    {cita.clientEmail}
                  </a>
                </p>
              </div>

              {moviendo ? (
                <MoverCita
                  cita={cita}
                  profesionales={profesionales}
                  onListo={() => setMoviendo(false)}
                />
              ) : (
                <div className="grid gap-3 border-t pt-4">
                  {cita.status === "CONFIRMED" && (
                    <>
                      {empezo ? (
                        <div className="grid grid-cols-2 gap-2">
                          <Button
                            disabled={pendiente}
                            onClick={() => cambiar("DONE")}
                          >
                            <Check aria-hidden="true" />
                            Atendida
                          </Button>
                          <Button
                            variant="outline"
                            disabled={pendiente}
                            onClick={() => cambiar("NO_SHOW")}
                          >
                            <UserX aria-hidden="true" />
                            No vino
                          </Button>
                        </div>
                      ) : (
                        <p className="text-sm text-muted-foreground">
                          Podrás marcar si vino cuando empiece la cita.
                        </p>
                      )}
                      <div className="grid grid-cols-2 gap-2">
                        <Button
                          variant="outline"
                          disabled={pendiente}
                          onClick={() => setMoviendo(true)}
                        >
                          <CalendarClock aria-hidden="true" />
                          Mover
                        </Button>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button variant="destructive" disabled={pendiente}>
                              <X aria-hidden="true" />
                              Cancelar cita
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>
                                ¿Cancelar la cita de {cita.clientName}?
                              </AlertDialogTitle>
                              <AlertDialogDescription>
                                El horario queda libre y le enviamos un correo
                                avisando. Si fue un error, puedes reactivarla
                                mientras el horario siga libre.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>
                                No, mantenerla
                              </AlertDialogCancel>
                              <AlertDialogAction
                                variant="destructive"
                                onClick={() => cambiar("CANCELLED")}
                              >
                                Sí, cancelar
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </>
                  )}

                  {(cita.status === "DONE" || cita.status === "NO_SHOW") && (
                    <div className="grid gap-2">
                      <p className="text-sm text-muted-foreground">
                        ¿Te equivocaste al marcarla?
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        <Button
                          variant="outline"
                          disabled={pendiente}
                          onClick={() =>
                            cambiar(cita.status === "DONE" ? "NO_SHOW" : "DONE")
                          }
                        >
                          {cita.status === "DONE"
                            ? "Marcar «no vino»"
                            : "Marcar atendida"}
                        </Button>
                        <Button
                          variant="ghost"
                          disabled={pendiente}
                          onClick={() => cambiar("CONFIRMED")}
                        >
                          <RotateCcw aria-hidden="true" />
                          Quitar marca
                        </Button>
                      </div>
                    </div>
                  )}

                  {cita.status === "CANCELLED" &&
                    (empezo ? (
                      <p className="text-sm text-muted-foreground">
                        Esta cita se canceló y su horario ya pasó.
                      </p>
                    ) : (
                      <Button
                        variant="outline"
                        disabled={pendiente}
                        onClick={() => cambiar("CONFIRMED")}
                      >
                        <RotateCcw aria-hidden="true" />
                        Reactivar cita
                      </Button>
                    ))}

                  {pendiente && (
                    <p className="flex items-center gap-2 text-sm text-muted-foreground">
                      <LoaderCircle
                        aria-hidden="true"
                        className="size-4 animate-spin"
                      />
                      Guardando…
                    </p>
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
