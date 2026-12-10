"use client";

import { LoaderCircle } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { abrirSesion } from "@/app/panel/acciones";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ErrorApi, pedir } from "@/lib/api";

/** Cuentas de la demo: también están en el README. */
const DEMO = [
  { rol: "Administración", email: "admin@barberiafilo.pe" },
  { rol: "Barbero (Diego)", email: "diego@barberiafilo.pe" },
];
const CLAVE_DEMO = "filo-demo-2026";

/**
 * Los parámetros se leen en el navegador, no al renderizar: así el formulario
 * entero va en el HTML inicial y la tarjeta no salta al cargar.
 */
const leerParametros = () => window.location.search;
const sinParametros = () => "";
const nadaQueEscuchar = () => () => {};

export function FormularioEntrar() {
  const busqueda = useSyncExternalStore(
    nadaQueEscuchar,
    leerParametros,
    sinParametros,
  );
  const vencida = new URLSearchParams(busqueda).has("vencida");
  const [email, setEmail] = useState("");
  const [clave, setClave] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const aviso =
    error ??
    (vencida ? "Tu sesión venció. Vuelve a entrar para seguir." : null);

  const entrar = async (e: React.FormEvent) => {
    e.preventDefault();
    setEnviando(true);
    setError(null);
    try {
      const { accessToken } = await pedir<{ accessToken: string }>(
        "/auth/login",
        { method: "POST", body: JSON.stringify({ email, password: clave }) },
      );
      const volver = new URLSearchParams(busqueda).get("volver");
      const resultado = await abrirSesion(accessToken, volver ?? undefined);
      // Si todo va bien, abrirSesion redirige y no vuelve aquí.
      if (resultado && !resultado.ok) setError(resultado.error);
    } catch (e) {
      setError(
        e instanceof ErrorApi
          ? e.message
          : "No pudimos iniciar la sesión. Inténtalo de nuevo.",
      );
    } finally {
      setEnviando(false);
    }
  };

  return (
    <>
      <form onSubmit={entrar} className="mt-6 grid gap-4">
        <div className="grid gap-2">
          <Label htmlFor="email">Correo</Label>
          <Input
            id="email"
            type="email"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="clave">Contraseña</Label>
          <Input
            id="clave"
            type="password"
            autoComplete="current-password"
            required
            value={clave}
            onChange={(e) => setClave(e.target.value)}
          />
        </div>
        {aviso && (
          <p
            role="alert"
            className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive"
          >
            {aviso}
          </p>
        )}
        <Button type="submit" size="lg" disabled={enviando}>
          {enviando && (
            <LoaderCircle aria-hidden="true" className="animate-spin" />
          )}
          Entrar
        </Button>
      </form>

      <div className="mt-6 rounded-xl border border-dashed bg-muted/50 p-4 text-sm">
        <p className="font-semibold">¿Vienes a ver la demo?</p>
        <p className="mt-1 text-muted-foreground">
          Usa una de estas cuentas de prueba. Los datos se reinician seguido.
        </p>
        <div className="mt-3 grid gap-2">
          {DEMO.map((cuenta) => (
            <Button
              key={cuenta.email}
              type="button"
              variant="outline"
              className="h-auto justify-start py-2 text-left"
              onClick={() => {
                setEmail(cuenta.email);
                setClave(CLAVE_DEMO);
              }}
            >
              <span>
                <span className="block font-semibold">{cuenta.rol}</span>
                <span className="block text-xs text-muted-foreground">
                  {cuenta.email}
                </span>
              </span>
            </Button>
          ))}
        </div>
      </div>
    </>
  );
}
