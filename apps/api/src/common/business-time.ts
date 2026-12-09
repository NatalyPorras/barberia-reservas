// Hora del negocio. La base de datos guarda instantes en UTC; las fechas de
// calendario ("2026-12-09") y los minutos del día son siempre hora de Lima.

export const BUSINESS_TIME_ZONE = "America/Lima";

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string) {
  let formatter = formatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    formatters.set(timeZone, formatter);
  }
  return formatter;
}

function zonedParts(instant: Date, timeZone: string) {
  const parts: Record<string, number> = {};
  for (const { type, value } of formatterFor(timeZone).formatToParts(instant)) {
    if (type !== "literal") parts[type] = Number(value);
  }
  return parts as Record<
    "year" | "month" | "day" | "hour" | "minute" | "second",
    number
  >;
}

/** Diferencia en minutos entre la zona y UTC en ese instante (Lima: -300). */
function offsetMinutes(instant: Date, timeZone: string) {
  const p = zonedParts(instant, timeZone);
  const asUtc = Date.UTC(
    p.year,
    p.month - 1,
    p.day,
    p.hour,
    p.minute,
    p.second,
  );
  const wholeSeconds = Math.floor(instant.getTime() / 1000) * 1000;
  return Math.round((asUtc - wholeSeconds) / MINUTE_MS);
}

function parseDate(date: string) {
  const match = DATE_RE.exec(date);
  if (!match) throw new Error(`Fecha inválida: ${date}`);
  const [y, m, d] = match.slice(1).map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d));
  if (utc.getUTCMonth() !== m - 1 || utc.getUTCDate() !== d) {
    throw new Error(`Fecha inválida: ${date}`);
  }
  return utc;
}

function formatDate(utcMidnight: Date) {
  return utcMidnight.toISOString().slice(0, 10);
}

export function isValidDate(date: string) {
  try {
    parseDate(date);
    return true;
  } catch {
    return false;
  }
}

/** Instante UTC de una fecha y minuto del día en la zona del negocio. */
export function zonedToUtc(
  date: string,
  minuteOfDay: number,
  timeZone = BUSINESS_TIME_ZONE,
): Date {
  const guess = parseDate(date).getTime() + minuteOfDay * MINUTE_MS;
  const first = guess - offsetMinutes(new Date(guess), timeZone) * MINUTE_MS;
  // Segunda pasada por si un cambio de hora cae entre la estimación y el resultado.
  const second = guess - offsetMinutes(new Date(first), timeZone) * MINUTE_MS;
  return new Date(second);
}

/** Fecha, minuto del día y día de la semana de un instante en la zona del negocio. */
export function utcToZoned(instant: Date, timeZone = BUSINESS_TIME_ZONE) {
  const p = zonedParts(instant, timeZone);
  const date = formatDate(new Date(Date.UTC(p.year, p.month - 1, p.day)));
  return {
    date,
    minuteOfDay: p.hour * 60 + p.minute,
    dayOfWeek: dayOfWeek(date),
  };
}

/** Fecha de hoy en la zona del negocio. */
export function todayInZone(now = new Date(), timeZone = BUSINESS_TIME_ZONE) {
  return utcToZoned(now, timeZone).date;
}

export function addDays(date: string, days: number) {
  return formatDate(new Date(parseDate(date).getTime() + days * DAY_MS));
}

/** 0 = domingo … 6 = sábado, igual que WorkingHours.dayOfWeek. */
export function dayOfWeek(date: string) {
  return parseDate(date).getUTCDay();
}

/** Lunes de la semana de esa fecha. */
export function startOfWeek(date: string) {
  return addDays(date, -((dayOfWeek(date) + 6) % 7));
}

/** 600 → "10:00" */
export function formatMinute(minuteOfDay: number) {
  const h = Math.floor(minuteOfDay / 60);
  const m = minuteOfDay % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}
