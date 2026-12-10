"use client";

import { LogOut } from "lucide-react";
import { useTransition } from "react";
import { cerrarSesion, olvidarSesion } from "@/app/panel/acciones";
import { Button } from "@/components/ui/button";

/**
 * Cierra la sesión y recarga la página completa: así el navegador olvida las
 * pantallas del panel que guarda en memoria (importa en un computador
 * compartido del local). Sin JavaScript, el formulario usa `cerrarSesion`.
 */
export function BotonSalir({ compacto = false }: { compacto?: boolean }) {
  const [pendiente, iniciar] = useTransition();
  return (
    <form
      action={cerrarSesion}
      onSubmit={(e) => {
        e.preventDefault();
        iniciar(async () => {
          await olvidarSesion();
          window.location.replace("/panel/entrar");
        });
      }}
    >
      <Button
        type="submit"
        variant="ghost"
        size={compacto ? "icon" : "default"}
        className="size-11"
        aria-label="Cerrar sesión"
        title="Cerrar sesión"
        disabled={pendiente}
      >
        <LogOut aria-hidden="true" />
        {!compacto && "Salir"}
      </Button>
    </form>
  );
}
