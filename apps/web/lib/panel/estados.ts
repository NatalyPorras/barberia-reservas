import type { EstadoCitaPanel } from "./tipos";

export const ESTADOS: Record<
  EstadoCitaPanel,
  { etiqueta: string; bloque: string; insignia: string }
> = {
  CONFIRMED: {
    etiqueta: "Confirmada",
    bloque:
      "border-primary bg-[color-mix(in_oklch,var(--primary)_12%,var(--card))]",
    insignia: "bg-primary/10 text-primary",
  },
  DONE: {
    etiqueta: "Atendida",
    bloque:
      "border-exito bg-[color-mix(in_oklch,var(--exito)_12%,var(--card))]",
    insignia: "bg-exito/10 text-exito",
  },
  NO_SHOW: {
    etiqueta: "No vino",
    bloque:
      "border-destructive bg-[color-mix(in_oklch,var(--destructive)_10%,var(--card))] text-muted-foreground",
    insignia: "bg-destructive/10 text-destructive",
  },
  CANCELLED: {
    etiqueta: "Cancelada",
    bloque: "border-border bg-muted text-muted-foreground line-through",
    insignia: "bg-muted text-muted-foreground",
  },
};
