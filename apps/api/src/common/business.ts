// Datos del negocio (inventado) que aparecen en los correos.
export const BUSINESS = {
  name: "Barbería Filo",
  address: "Jr. Colina 108, Barranco, Lima",
  phone: "987 654 321",
} as const;

const money = new Intl.NumberFormat("es-PE", {
  style: "currency",
  currency: "PEN",
});

/** 3500 → "S/ 35.00" */
export function formatPrice(cents: number) {
  return money.format(cents / 100);
}

const longDate = new Intl.DateTimeFormat("es-PE", {
  timeZone: "America/Lima",
  weekday: "long",
  day: "numeric",
  month: "long",
});

/** → "jueves 17 de diciembre" (hora de Lima). */
export function formatLongDate(instant: Date) {
  return longDate.format(instant);
}

/** Orígenes de la web en WEB_URL (separados por coma), sin espacios ni "/" final. */
export function webOrigins(value = "http://localhost:3000") {
  return value
    .split(",")
    .map((origin) => origin.trim().replace(/\/+$/, ""))
    .filter(Boolean);
}
