// Formatos en español de Perú y hora de Lima, iguales en servidor y navegador.
export const ZONA = "America/Lima";

const soles = new Intl.NumberFormat("es-PE", {
  style: "currency",
  currency: "PEN",
});

/** 3500 → "S/ 35.00" */
export function precio(centimos: number) {
  return soles.format(centimos / 100);
}

/** 3500 → "S/ 35" (sin céntimos si son cero), para listas. */
export function precioCorto(centimos: number) {
  return centimos % 100 === 0 ? `S/ ${centimos / 100}` : precio(centimos);
}

/** 45 → "45 min"; 60 → "1 h"; 90 → "1 h 30 min" */
export function duracion(minutos: number) {
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/** Fecha de hoy en Lima, AAAA-MM-DD. */
export function hoyEnLima(ahora = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: ZONA,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(ahora);
}

/** Suma días a una fecha AAAA-MM-DD (aritmética de calendario, sin zona). */
export function sumarDias(fecha: string, dias: number) {
  const [y, m, d] = fecha.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + dias)).toISOString().slice(0, 10);
}

/** Mediodía UTC de una fecha: sirve para formatearla sin que cambie de día. */
function mediodia(fecha: string) {
  return new Date(`${fecha}T12:00:00Z`);
}

const formatoDia = (opciones: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("es-PE", { timeZone: "UTC", ...opciones });

const diaSemanaCorto = formatoDia({ weekday: "short" });
const diaMes = formatoDia({ day: "numeric" });
const mesCorto = formatoDia({ month: "short" });
const fechaLarga = formatoDia({
  weekday: "long",
  day: "numeric",
  month: "long",
});

/** "2026-12-11" → { semana: "vie", dia: "11", mes: "dic" } */
export function partesFecha(fecha: string) {
  const d = mediodia(fecha);
  return {
    semana: diaSemanaCorto.format(d).replace(".", ""),
    dia: diaMes.format(d),
    mes: mesCorto.format(d).replace(".", ""),
  };
}

/** "2026-12-11" → "viernes 11 de diciembre" (con "hoy" y "mañana"). */
export function fechaEnPalabras(fecha: string, hoy = hoyEnLima()) {
  const texto = fechaLarga.format(mediodia(fecha)).replace(",", "");
  if (fecha === hoy) return `hoy, ${texto}`;
  if (fecha === sumarDias(hoy, 1)) return `mañana, ${texto}`;
  return texto;
}

/** Enlace para agregar la cita a Google Calendar. */
export function enlaceGoogleCalendar(cita: {
  titulo: string;
  inicio: string;
  fin: string;
  detalle: string;
  lugar: string;
}) {
  const sello = (iso: string) =>
    iso.replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: cita.titulo,
    dates: `${sello(cita.inicio)}/${sello(cita.fin)}`,
    details: cita.detalle,
    location: cita.lugar,
    ctz: ZONA,
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}
