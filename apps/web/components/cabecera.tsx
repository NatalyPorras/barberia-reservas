import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Marca } from "./marca";

export function Cabecera() {
  return (
    <header className="sticky top-0 z-30 border-b bg-background/90 backdrop-blur supports-backdrop-filter:bg-background/75">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Marca />
        <nav aria-label="Principal" className="flex items-center gap-1">
          <Link
            href="/#servicios"
            className="hidden min-h-11 items-center rounded-lg px-3 text-sm font-medium text-muted-foreground hover:text-foreground sm:inline-flex"
          >
            Servicios
          </Link>
          <Link
            href="/#equipo"
            className="hidden min-h-11 items-center rounded-lg px-3 text-sm font-medium text-muted-foreground hover:text-foreground sm:inline-flex"
          >
            Equipo
          </Link>
          <Link
            href="/#visitanos"
            className="hidden min-h-11 items-center rounded-lg px-3 text-sm font-medium text-muted-foreground hover:text-foreground sm:inline-flex"
          >
            Visítanos
          </Link>
          <Button asChild className="ml-2">
            <Link href="/reservar">Reservar</Link>
          </Button>
        </nav>
      </div>
    </header>
  );
}
