import { bookingEmail, type BookingForEmail } from "./booking-emails.js";

const booking: BookingForEmail = {
  clientName: 'Ana <script>alert("x")</script> Rojas',
  clientEmail: "ana@example.com",
  startsAt: new Date("2026-12-17T15:30:00Z"), // jueves 17, 10:30 en Lima
  priceCents: 5500,
  cancelToken: "token-de-prueba-1234567890",
  service: { name: "Corte + barba", durationMinutes: 60 },
  professional: { name: "Diego Salazar" },
};
const WEB = "https://filo.example.com";

describe("correos de reserva", () => {
  it("la confirmación trae fecha en hora de Lima, precio y enlace para cancelar", () => {
    const mail = bookingEmail("confirmed", booking, WEB);
    expect(mail.to).toBe("ana@example.com");
    expect(mail.subject).toBe("Tu cita en Barbería Filo está confirmada");
    expect(mail.text).toContain("Cuándo: jueves, 17 de diciembre, 10:30");
    expect(mail.text).toMatch(/S\/\s55\.00/);
    expect(mail.text).toContain(
      `Cancelar mi cita: ${WEB}/cancelar/token-de-prueba-1234567890`,
    );
    expect(mail.html).toContain(
      `href="${WEB}/cancelar/token-de-prueba-1234567890"`,
    );
  });

  it("escapa el nombre del cliente en el HTML", () => {
    const { html } = bookingEmail("confirmed", booking, WEB);
    expect(html).not.toContain("<script>");
    expect(html).toContain("Hola, Ana.");
  });

  it("la cancelación invita a reservar otra vez en vez de cancelar", () => {
    const mail = bookingEmail("cancelled", booking, WEB);
    expect(mail.subject).toBe("Tu cita en Barbería Filo fue cancelada");
    expect(mail.text).toContain(`Reservar otra cita: ${WEB}/reservar`);
    expect(mail.text).not.toContain("/cancelar/");
  });
});
