import {
  addDays,
  dayOfWeek,
  formatMinute,
  isValidDate,
  startOfWeek,
  todayInZone,
  utcToZoned,
  zonedToUtc,
} from "./business-time.js";

describe("hora del negocio (America/Lima)", () => {
  it("convierte una hora de Lima a UTC (Lima es UTC-5)", () => {
    expect(zonedToUtc("2026-12-09", 10 * 60).toISOString()).toBe(
      "2026-12-09T15:00:00.000Z",
    );
  });

  it("una hora de la noche en Lima ya es el día siguiente en UTC", () => {
    expect(zonedToUtc("2026-12-31", 21 * 60 + 30).toISOString()).toBe(
      "2027-01-01T02:30:00.000Z",
    );
  });

  it("lee un instante UTC como fecha y minuto de Lima", () => {
    expect(utcToZoned(new Date("2027-01-01T02:30:00Z"))).toEqual({
      date: "2026-12-31",
      minuteOfDay: 21 * 60 + 30,
      dayOfWeek: 4,
    });
  });

  it("ida y vuelta da el mismo resultado", () => {
    const instant = zonedToUtc("2026-03-08", 9 * 60 + 15);
    expect(utcToZoned(instant)).toMatchObject({
      date: "2026-03-08",
      minuteOfDay: 9 * 60 + 15,
    });
  });

  it("respeta el cambio de hora en zonas que lo tienen", () => {
    // En Nueva York, el 8 de marzo de 2026 a las 10:00 ya es horario de verano (UTC-4).
    expect(
      zonedToUtc("2026-03-08", 10 * 60, "America/New_York").toISOString(),
    ).toBe("2026-03-08T14:00:00.000Z");
  });

  it('"hoy" depende de Lima, no de UTC', () => {
    // 03:00 UTC del 10 de diciembre todavía es 9 de diciembre en Lima.
    expect(todayInZone(new Date("2026-12-10T03:00:00Z"))).toBe("2026-12-09");
  });

  it("suma días cruzando meses y años", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("calcula el día de la semana y el lunes de la semana", () => {
    expect(dayOfWeek("2026-12-09")).toBe(3); // miércoles
    expect(startOfWeek("2026-12-09")).toBe("2026-12-07");
    expect(startOfWeek("2026-12-13")).toBe("2026-12-07"); // domingo
    expect(startOfWeek("2026-12-07")).toBe("2026-12-07");
  });

  it("valida fechas", () => {
    expect(isValidDate("2026-02-28")).toBe(true);
    expect(isValidDate("2026-02-30")).toBe(false);
    expect(isValidDate("9-12-2026")).toBe(false);
  });

  it("formatea minutos del día", () => {
    expect(formatMinute(600)).toBe("10:00");
    expect(formatMinute(15 * 60 + 45)).toBe("15:45");
  });
});
