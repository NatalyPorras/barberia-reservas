import { Suspense } from "react";
import { Marca } from "@/components/marca";
import { BotonSalir } from "@/components/panel/boton-salir";
import { Navegacion, UsuarioLateral } from "@/components/panel/navegacion";

export default function LayoutPrivado({ children }: LayoutProps<"/panel">) {
  return (
    <div className="flex min-h-svh flex-col lg:flex-row">
      {/* Escritorio: barra lateral fija. */}
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-svh lg:w-60 lg:shrink-0 lg:flex-col lg:border-r lg:bg-card">
        <div className="px-5 py-4">
          <Marca href="/panel" />
        </div>
        <Suspense fallback={<EsqueletoNav />}>
          <Navegacion variante="lateral" />
        </Suspense>
        <div className="mt-auto border-t p-3">
          <Suspense>
            <UsuarioLateral />
          </Suspense>
        </div>
      </aside>

      {/* Celular: cabecera arriba y pestañas abajo. */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b bg-background/95 px-4 backdrop-blur lg:hidden">
        <Marca href="/panel" className="text-lg" />
        <BotonSalir compacto />
      </header>

      <main id="contenido" className="min-w-0 flex-1 pb-24 lg:pb-0">
        {children}
      </main>

      <nav
        aria-label="Panel"
        className="fixed inset-x-0 bottom-0 z-30 border-t bg-card pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <Suspense fallback={<div className="h-16" />}>
          <Navegacion variante="inferior" />
        </Suspense>
      </nav>
    </div>
  );
}

function EsqueletoNav() {
  return (
    <div className="grid gap-1 px-3" aria-hidden="true">
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="h-10 animate-pulse rounded-lg bg-muted" />
      ))}
    </div>
  );
}
