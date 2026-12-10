// Fechas y horas del panel, siempre en hora de Lima.
import { sumarDias, ZONA } from "@/lib/formato";

/** Perú no cambia de hora desde 1994: Lima es siempre UTC−5. */
const DESFASE_LIMA = "-05:00";

export const DIAS_SEMANA = [
  "Domingo",
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
] as const;

/** Orden de la semana en el panel: de lunes a domingo. */
export const ORDEN_SEMANA = [1, 2, 3, 4, 5, 6, 0] as const;

const partesLima = new Intl.DateTimeFormat("en-CA", {
  timeZone: ZONA,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** Un instante ISO → día (AAAA-MM-DD) y minuto del día en Lima. */
export function enLima(iso: string) {
  const p = Object.fromEntries(
    partesLima.formatToParts(new Date(iso)).map((x) => [x.type, x.value]),
  );
  return {
    fecha: `${p.year}-${p.month}-${p.day}`,
    minuto: Number(p.hour) * 60 + Number(p.minute),
  };
}

/** Día y minuto de Lima → instante ISO con su desfase. */
export function isoDesdeLima(fecha: string, minuto: number) {
  return `${fecha}T${hora(minuto)}:00${DESFASE_LIMA}`;
}

/** 0 = domingo, como en la API. */
export function diaSemana(fecha: string) {
  return new Date(`${fecha}T12:00:00Z`).getUTCDay();
}

/** El lunes de la semana de esa fecha. */
export function lunesDe(fecha: string) {
  return sumarDias(fecha, -((diaSemana(fecha) + 6) % 7));
}

/** 570 → "09:30" */
export function hora(minuto: number) {
  const h = Math.floor(minuto / 60);
  return `${String(h).padStart(2, "0")}:${String(minuto % 60).padStart(2, "0")}`;
}

/** "09:30" → 570 */
export function minutoDe(texto: string) {
  const [h, m] = texto.split(":").map(Number);
  return h * 60 + m;
}

/** Horas de 15 en 15 minutos, para los selectores. */
export function horasDelDia(desde = 6 * 60, hasta = 23 * 60) {
  const horas: number[] = [];
  for (let m = desde; m <= hasta; m += 15) horas.push(m);
  return horas;
}

export function esFechaValida(texto: string | undefined): texto is string {
  return (
    typeof texto === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(texto) &&
    !Number.isNaN(Date.parse(`${texto}T12:00:00Z`)) &&
    new Date(`${texto}T12:00:00Z`).toISOString().startsWith(texto)
  );
}
