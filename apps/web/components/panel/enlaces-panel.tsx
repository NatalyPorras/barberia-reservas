"use client";

import { cn } from "cn";
import {
  CalendarDays,
  Clock,
  LayoutDashboard,
  Scissors,
  Users,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const ICONOS = {
  resumen: LayoutDashboard,
  agenda: CalendarDays,
  servicios: Scissors,
  equipo: Users,
  horario: Clock,
};

export interface ItemPanel {
  href: string;
  texto: string;
  icono: keyof typeof ICONOS;
}

export function EnlacesPanel({
  items,
  variante,
}: {
  items: ItemPanel[];
  variante: "lateral" | "inferior";
}) {
  const ruta = usePathname();
  const activo = (href: string) =>
    href === "/panel" ? ruta === href : ruta.startsWith(href);

  if (variante === "inferior") {
    return (
      <ul
        className="grid"
        style={{ gridTemplateColumns: `repeat(${items.length}, 1fr)` }}
      >
        {items.map((item) => {
          const Icono = ICONOS[item.icono];
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={activo(item.href) ? "page" : undefined}
                className={cn(
                  "flex h-16 flex-col items-center justify-center gap-1 text-xs font-medium text-muted-foreground",
                  activo(item.href) && "text-primary",
                )}
              >
                <Icono aria-hidden="true" className="size-5" />
                {item.texto}
              </Link>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <ul className="grid gap-1 px-3">
      {items.map((item) => {
        const Icono = ICONOS[item.icono];
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={activo(item.href) ? "page" : undefined}
              className={cn(
                "flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
                activo(item.href) && "bg-secondary text-secondary-foreground",
              )}
            >
              <Icono aria-hidden="true" className="size-4" />
              {item.texto}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
