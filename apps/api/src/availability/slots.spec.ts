import {
  formatMinute,
  utcToZoned,
  zonedToUtc,
} from "../common/business-time.js";
import { computeSlots, overlaps, type SlotInput } from "./slots.js";

// Miércoles 16 de diciembre de 2026, hora de Lima.
const DATE = "2026-12-16";
const at = (hour: number, minute = 0) => zonedToUtc(DATE, hour * 60 + minute);
const h = (hour: number, minute = 0) => hour * 60 + minute;

/** Los horarios como texto "HH:mm" de Lima, más fácil de leer en los tests. */
function times(input: Partial<SlotInput>) {
  return computeSlots({
    date: DATE,
    durationMinutes: 30,
    workingHours: [{ startMinute: h(10), endMinute: h(12) }],
    busy: [],
    notBefore: new Date("2000-01-01T00:00:00Z"),
    ...input,
  }).map((slot) => formatMinute(utcToZoned(slot).minuteOfDay));
}

describe("computeSlots: horarios libres", () => {
  it("ofrece bloques de 15 minutos donde entra el servicio completo", () => {
    expect(times({})).toEqual([
      "10:00",
      "10:15",
      "10:30",
      "10:45",
      "11:00",
      "11:15",
      "11:30",
    ]);
  });

  it("un servicio más largo deja menos horarios al final del tramo", () => {
    expect(times({ durationMinutes: 60 })).toEqual([
      "10:00",
      "10:15",
      "10:30",
      "10:45",
      "11:00",
    ]);
  });

  it("un servicio que no entra en el tramo no tiene horarios", () => {
    expect(times({ durationMinutes: 150 })).toEqual([]);
  });

  it("sin horario de atención ese día no hay horarios", () => {
    expect(times({ workingHours: [] })).toEqual([]);
  });

  it("respeta la pausa entre turno de mañana y tarde", () => {
    expect(
      times({
        durationMinutes: 45,
        workingHours: [
          { startMinute: h(10), endMinute: h(11) },
          { startMinute: h(15), endMinute: h(16) },
        ],
      }),
    ).toEqual(["10:00", "10:15", "15:00", "15:15"]);
  });

  it("si el turno empieza a una hora rara, el primer horario se redondea hacia arriba", () => {
    expect(
      times({ workingHours: [{ startMinute: h(10, 5), endMinute: h(11) }] }),
    ).toEqual(["10:15", "10:30"]);
  });

  it("no se cruza con una cita existente, ni antes ni después", () => {
    // Cita de 10:30 a 11:00: un corte de 30 min no puede empezar a las 10:15
    // (terminaría 10:45) pero sí justo al terminar, a las 11:00.
    expect(times({ busy: [{ start: at(10, 30), end: at(11) }] })).toEqual([
      "10:00",
      "11:00",
      "11:15",
      "11:30",
    ]);
  });

  it("una cita que termina justo cuando empieza otra no choca", () => {
    expect(
      overlaps(
        { start: at(10), end: at(10, 30) },
        { start: at(10, 30), end: at(11) },
      ),
    ).toBe(false);
  });

  it("un día libre de varias horas bloquea todo lo que toca", () => {
    expect(
      times({
        workingHours: [{ startMinute: h(10), endMinute: h(14) }],
        busy: [{ start: at(10, 20), end: at(13) }],
      }),
    ).toEqual(["13:00", "13:15", "13:30"]);
  });

  it("un día libre de día completo no deja horarios", () => {
    expect(
      times({
        busy: [
          { start: zonedToUtc(DATE, 0), end: zonedToUtc("2026-12-17", 0) },
        ],
      }),
    ).toEqual([]);
  });

  it("no ofrece horarios que ya pasaron o que están dentro de la anticipación mínima", () => {
    expect(times({ notBefore: at(11, 10) })).toEqual(["11:15", "11:30"]);
  });

  it("tramos que se superponen no repiten horarios", () => {
    expect(
      times({
        workingHours: [
          { startMinute: h(10), endMinute: h(11) },
          { startMinute: h(10, 30), endMinute: h(11, 30) },
        ],
      }),
    ).toEqual(["10:00", "10:15", "10:30", "10:45", "11:00"]);
  });

  it("devuelve instantes UTC de la hora de Lima", () => {
    const [first] = computeSlots({
      date: DATE,
      durationMinutes: 30,
      workingHours: [{ startMinute: h(10), endMinute: h(11) }],
      busy: [],
      notBefore: new Date(0),
    });
    expect(first.toISOString()).toBe("2026-12-16T15:00:00.000Z");
  });
});
