import { randomBytes } from "node:crypto";
import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import type { App } from "supertest/types.js";
import { isOverlapViolation } from "../src/bookings/bookings.service.js";
import {
  addDays,
  dayOfWeek,
  todayInZone,
  zonedToUtc,
} from "../src/common/business-time.js";
import { PrismaService } from "../src/prisma/prisma.service.js";
import { createTestApp } from "./create-app.js";

// Reservas contra la base real. Crea un servicio y un profesional propios,
// con horario de 10:00 a 12:00 dentro de una semana, y los borra al final.
describe("Reservas (e2e)", () => {
  let app: INestApplication<App>;
  let sentMail: Awaited<ReturnType<typeof createTestApp>>["sentMail"];
  let prisma: PrismaService;
  let serviceId: string;
  let professionalId: string;

  const date = addDays(todayInZone(), 7);
  const at = (hour: number, minute = 0) => zonedToUtc(date, hour * 60 + minute);
  const client = {
    clientName: "Cliente de Prueba",
    clientPhone: "987 654 321",
    clientEmail: "Prueba@Example.com",
  };
  const api = () => request(app.getHttpServer());
  const availableTimes = async () => {
    const res = await api()
      .get("/availability")
      .query({ serviceId, professionalId, date })
      .expect(200);
    return (res.body as { slots: { time: string }[] }).slots.map((s) => s.time);
  };

  beforeAll(async () => {
    ({ app, sentMail } = await createTestApp());
    prisma = app.get(PrismaService);
    const service = await prisma.service.create({
      data: {
        name: "Servicio de prueba (e2e)",
        durationMinutes: 30,
        priceCents: 3000,
      },
    });
    serviceId = service.id;
    const professional = await prisma.professional.create({
      data: {
        name: "Profesional de prueba (e2e)",
        workingHours: {
          create: {
            dayOfWeek: dayOfWeek(date),
            startMinute: 600,
            endMinute: 720,
          },
        },
      },
    });
    professionalId = professional.id;
  });

  afterAll(async () => {
    await prisma.booking.deleteMany({
      where: { OR: [{ professionalId }, { serviceId }] },
    });
    await prisma.professional.delete({ where: { id: professionalId } });
    await prisma.service.delete({ where: { id: serviceId } });
    await app.close();
  });

  it("muestra los horarios libres en bloques de 15 minutos", async () => {
    expect(await availableTimes()).toEqual([
      "10:00",
      "10:15",
      "10:30",
      "10:45",
      "11:00",
      "11:15",
      "11:30",
    ]);
  });

  it("de cinco reservas simultáneas al mismo horario, solo entra una", async () => {
    const body = {
      serviceId,
      professionalId,
      start: at(10).toISOString(),
      ...client,
    };
    const responses = await Promise.all(
      Array.from({ length: 5 }, () => api().post("/bookings").send(body)),
    );
    const statuses = responses.map((r) => r.status).sort();
    expect(statuses).toEqual([201, 409, 409, 409, 409]);

    const created = responses.find((r) => r.status === 201)!.body as {
      time: string;
      date: string;
      cancelToken: string;
      service: { priceCents: number };
    };
    expect(created).toMatchObject({
      date,
      time: "10:00",
      service: { priceCents: 3000 },
    });
    expect(created.cancelToken).toMatch(/^[\w-]{32}$/);

    // Un solo correo de confirmación, con el enlace para cancelar.
    await vi.waitFor(() => expect(sentMail).toHaveBeenCalledTimes(1));
    const [mail] = sentMail.mock.calls[0];
    expect(mail.to).toBe("prueba@example.com");
    expect(mail.subject).toBe("Tu cita en Barbería Filo está confirmada");
    expect(mail.text).toContain(
      `http://localhost:3000/cancelar/${created.cancelToken}`,
    );
    expect(mail.html).toContain(`/cancelar/${created.cancelToken}`);

    const rejected = responses.find((r) => r.status === 409)!.body as {
      message: string;
    };
    expect(rejected.message).toBe(
      "Ese horario acaba de ocuparse. Elige otro, por favor.",
    );

    expect(
      await prisma.booking.count({
        where: { professionalId, status: "CONFIRMED" },
      }),
    ).toBe(1);
    // Guarda el correo normalizado.
    expect(
      await prisma.booking.findFirst({
        where: { professionalId },
        select: { clientEmail: true },
      }),
    ).toEqual({ clientEmail: "prueba@example.com" });
  });

  it("una reserva que se cruza a medias también se rechaza", async () => {
    // La cita de 10:00 dura hasta 10:30: empezar a las 10:15 choca.
    await api()
      .post("/bookings")
      .send({
        serviceId,
        professionalId,
        start: at(10, 15).toISOString(),
        ...client,
      })
      .expect(409);
  });

  it("la disponibilidad ya no ofrece los horarios ocupados", async () => {
    expect(await availableTimes()).toEqual([
      "10:30",
      "10:45",
      "11:00",
      "11:15",
      "11:30",
    ]);
  });

  it("la consulta por rango da lo mismo que día por día", async () => {
    const res = await api()
      .get("/availability/days")
      .query({ serviceId, professionalId, from: addDays(date, -1), days: 3 })
      .expect(200);
    const days = (
      res.body as { days: { date: string; slots: { time: string }[] }[] }
    ).days;
    expect(days.map((d) => d.date)).toEqual([
      addDays(date, -1),
      date,
      addDays(date, 1),
    ]);
    // Solo atiende ese día de la semana.
    expect(days.map((d) => d.slots.length)).toEqual([0, 5, 0]);
    expect(days[1].slots.map((s) => s.time)).toEqual(await availableTimes());
  });

  it("el rango no pasa de la ventana de reserva ni de 14 días", async () => {
    const last = addDays(todayInZone(), 30);
    const res = await api()
      .get("/availability/days")
      .query({ serviceId, from: addDays(last, -1), days: 3 })
      .expect(200);
    const days = (res.body as { days: { date: string; slots: unknown[] }[] })
      .days;
    expect(days).toHaveLength(3);
    expect(days[2]).toEqual({ date: addDays(last, 1), slots: [] });

    const tooLong = await api()
      .get("/availability/days")
      .query({ serviceId, from: todayInZone(), days: 15 })
      .expect(400);
    expect((tooLong.body as { message: string[] }).message).toEqual([
      "days: Se pueden pedir hasta 14 días.",
    ]);
  });

  it("la base de datos rechaza un choque aunque se salte la API", async () => {
    const error = await prisma.booking
      .create({
        data: {
          serviceId,
          professionalId,
          ...client,
          startsAt: at(10, 15),
          endsAt: at(10, 45),
          priceCents: 3000,
          cancelToken: randomBytes(24).toString("base64url"),
        },
      })
      .then(
        () => null,
        (e: unknown) => e,
      );
    expect(isOverlapViolation(error)).toBe(true);
  });

  it("cancelar con el token libera el horario y se puede repetir", async () => {
    const booking = await prisma.booking.findFirstOrThrow({
      where: { professionalId, status: "CONFIRMED" },
    });
    const path = `/bookings/cancel/${booking.cancelToken}`;

    const seen = await api().get(path).expect(200);
    expect(seen.body).toMatchObject({ status: "CONFIRMED", time: "10:00" });
    expect(seen.body).not.toHaveProperty("cancelToken");

    const cancelled = await api().post(path).expect(200);
    expect(cancelled.body).toMatchObject({ status: "CANCELLED" });
    await api().post(path).expect(200); // la segunda vez no es un error

    expect(await availableTimes()).toContain("10:00");
  });

  it("un token que no existe responde 404", async () => {
    await api()
      .get(`/bookings/cancel/${randomBytes(24).toString("base64url")}`)
      .expect(404);
  });

  it("valida los datos del cliente con mensajes en español", async () => {
    const res = await api()
      .post("/bookings")
      .send({
        serviceId,
        professionalId,
        start: at(11).toISOString(),
        clientName: "A",
        clientPhone: "abc",
        clientEmail: "no-es-correo",
      })
      .expect(400);
    expect((res.body as { message: string[] }).message).toEqual(
      expect.arrayContaining([
        expect.stringContaining("Escribe tu nombre."),
        expect.stringContaining("Escribe un teléfono válido"),
        expect.stringContaining("Escribe un correo válido"),
      ]),
    );
  });

  it("rechaza horarios que no caen en un bloque de 15 minutos", async () => {
    await api()
      .post("/bookings")
      .send({
        serviceId,
        professionalId,
        start: at(11, 10).toISOString(),
        ...client,
      })
      .expect(400);
  });

  it("rechaza fechas fuera de la ventana de 30 días", async () => {
    const lejos = zonedToUtc(addDays(todayInZone(), 45), 600);
    await api()
      .post("/bookings")
      .send({
        serviceId,
        professionalId,
        start: lejos.toISOString(),
        ...client,
      })
      .expect(400);
  });

  it("con 'cualquiera' asigna a un profesional que tenga libre", async () => {
    const res = await api()
      .post("/bookings")
      .send({ serviceId, start: at(11, 30).toISOString(), ...client })
      .expect(201);
    const { professional } = res.body as { professional: { id: string } };
    expect(professional.id).toBeTruthy();
    // Se limpia si la tomó alguien del seed.
    await prisma.booking.deleteMany({
      where: { serviceId, professionalId: { not: professionalId } },
    });
  });
});
