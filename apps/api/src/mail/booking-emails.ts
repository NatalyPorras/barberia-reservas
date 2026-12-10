// Correos al cliente: confirmación, cambio de horario y cancelación.
import { BUSINESS, formatLongDate, formatPrice } from "../common/business.js";
import { formatMinute, utcToZoned } from "../common/business-time.js";
import type { Mail } from "./mail.service.js";

export interface BookingForEmail {
  clientName: string;
  clientEmail: string;
  startsAt: Date;
  priceCents: number;
  cancelToken: string;
  service: { name: string; durationMinutes: number };
  professional: { name: string };
}

export type BookingEmailKind = "confirmed" | "rescheduled" | "cancelled";

const escape = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );

const COPY: Record<
  BookingEmailKind,
  { subject: string; title: string; intro: string }
> = {
  confirmed: {
    subject: "Tu cita en Barbería Filo está confirmada",
    title: "¡Listo, te esperamos!",
    intro: "Tu cita quedó reservada. Estos son los detalles:",
  },
  rescheduled: {
    subject: "Cambiamos el horario de tu cita en Barbería Filo",
    title: "Tu cita tiene un nuevo horario",
    intro: "Movimos tu cita. Estos son los nuevos detalles:",
  },
  cancelled: {
    subject: "Tu cita en Barbería Filo fue cancelada",
    title: "Tu cita fue cancelada",
    intro: "Cancelamos esta cita. Si fue un error, puedes reservar otra:",
  },
};

export function bookingEmail(
  kind: BookingEmailKind,
  booking: BookingForEmail,
  webUrl: string,
): Mail {
  const copy = COPY[kind];
  const firstName = booking.clientName.split(" ")[0];
  const when = `${formatLongDate(booking.startsAt)}, ${formatMinute(
    utcToZoned(booking.startsAt).minuteOfDay,
  )}`;
  const cancelUrl = `${webUrl}/cancelar/${booking.cancelToken}`;
  const actionUrl = kind === "cancelled" ? `${webUrl}/reservar` : cancelUrl;
  const actionLabel =
    kind === "cancelled" ? "Reservar otra cita" : "Cancelar mi cita";
  const actionHint =
    kind === "cancelled"
      ? ""
      : "¿No puedes venir? Cancela desde este enlace para liberar el horario.";

  const rows: [string, string][] = [
    ["Servicio", booking.service.name],
    ["Con", booking.professional.name],
    ["Cuándo", when],
    ["Duración", `${booking.service.durationMinutes} minutos`],
    ["Precio", `${formatPrice(booking.priceCents)} (pagas en el local)`],
    ["Dónde", BUSINESS.address],
  ];

  const text = [
    `Hola, ${firstName}:`,
    "",
    copy.intro,
    "",
    ...rows.map(([label, value]) => `${label}: ${value}`),
    "",
    actionHint,
    `${actionLabel}: ${actionUrl}`,
    "",
    `${BUSINESS.name} · ${BUSINESS.phone}`,
  ]
    .filter((line, i, all) => line || all[i - 1] !== "")
    .join("\n");

  const html = `<!doctype html>
<html lang="es">
<body style="margin:0;padding:24px 12px;background:#f4f1ec;font-family:Arial,Helvetica,sans-serif;color:#1c1917">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:12px;overflow:hidden">
    <tr><td style="background:#1c1917;color:#f4f1ec;padding:20px 28px;font-size:18px;font-weight:bold;letter-spacing:1px">${BUSINESS.name.toUpperCase()}</td></tr>
    <tr><td style="padding:28px">
      <h1 style="margin:0 0 8px;font-size:22px">${copy.title}</h1>
      <p style="margin:0 0 20px;font-size:15px;line-height:1.5">Hola, ${escape(firstName)}. ${copy.intro}</p>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="font-size:15px;line-height:1.5">
        ${rows
          .map(
            ([label, value]) =>
              `<tr><td style="padding:6px 0;color:#78716c;width:96px;vertical-align:top">${label}</td><td style="padding:6px 0;font-weight:bold">${escape(value)}</td></tr>`,
          )
          .join("\n        ")}
      </table>
      ${actionHint ? `<p style="margin:24px 0 12px;font-size:14px;color:#57534e">${actionHint}</p>` : '<div style="height:24px"></div>'}
      <a href="${escape(actionUrl)}" style="display:inline-block;background:#b45309;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:bold;font-size:15px">${actionLabel}</a>
    </td></tr>
    <tr><td style="padding:16px 28px;background:#faf8f5;font-size:13px;color:#78716c">${BUSINESS.name} · ${BUSINESS.address} · ${BUSINESS.phone}</td></tr>
  </table>
</body>
</html>`;

  return { to: booking.clientEmail, subject: copy.subject, html, text };
}
