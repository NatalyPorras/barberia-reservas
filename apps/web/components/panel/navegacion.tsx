import { usuarioActual } from "@/lib/panel/sesion";
import { BotonSalir } from "./boton-salir";
import { EnlacesPanel, type ItemPanel } from "./enlaces-panel";

/** Qué secciones ve cada rol. */
async function items(): Promise<ItemPanel[]> {
  const usuario = await usuarioActual();
  const base: ItemPanel[] = [
    { href: "/panel", texto: "Resumen", icono: "resumen" },
    { href: "/panel/agenda", texto: "Agenda", icono: "agenda" },
  ];
  if (usuario.role === "ADMIN") {
    return [
      ...base,
      { href: "/panel/servicios", texto: "Servicios", icono: "servicios" },
      { href: "/panel/equipo", texto: "Equipo", icono: "equipo" },
    ];
  }
  return usuario.professionalId
    ? [
        ...base,
        {
          href: `/panel/equipo/${usuario.professionalId}`,
          texto: "Mi horario",
          icono: "horario",
        },
      ]
    : base;
}

export async function Navegacion({
  variante,
}: {
  variante: "lateral" | "inferior";
}) {
  return <EnlacesPanel items={await items()} variante={variante} />;
}

export async function UsuarioLateral() {
  const usuario = await usuarioActual();
  return (
    <div className="flex items-center gap-2">
      <div className="min-w-0 flex-1 px-2">
        <p className="truncate text-sm font-semibold">{usuario.name}</p>
        <p className="truncate text-xs text-muted-foreground">
          {usuario.role === "ADMIN" ? "Administración" : "Barbero"}
        </p>
      </div>
      <BotonSalir compacto />
    </div>
  );
}
