import { randomBytes } from "node:crypto";
import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import type { App } from "supertest/types.js";
import { hashPassword } from "../src/auth/password.js";
import {
  addDays,
  dayOfWeek,
  todayInZone,
  zonedToUtc,
} from "../src/common/business-time.js";
import { PrismaService } from "../src/prisma/prisma.service.js";
import { createTestApp } from "./create-app.js";

// API del panel contra la base real. Crea sus propios usuarios, profesionales
// y servicio, con horario de 10:00 a 12:00 dentro de una semana, y los borra.
describe("Panel (e2e)", () => {
  let app: INestApplication<App>;
  let sentMail: Awaited<ReturnType<typeof createTestApp>>["sentMail"];
  let prisma: PrismaService;
  const tag = randomBytes(4).toString("hex");
  const password = "clave-de-prueba";
  const ids = {
    users: [] as string[],
    pros: [] as string[],
    services: [] as string[],
  };
  let adminToken: string;
  let staffToken: string;
  let ownPro: string; // vinculado al usuario STAFF
  let otherPro: string;
  let serviceId: string;

  const date = addDays(todayInZone(), 7);
  const at = (hour: number, minute = 0) => zonedToUtc(date, hour * 60 + minute);
  const api = () => request(app.getHttpServer());
  const as = (token: string) => ({ Authorization: `Bearer ${token}` });
  const client = {
    clientName: "Cliente del Panel",
    clientPhone: "912 345 678",
    clientEmail: "panel@example.com",
  };
  const login = async (email: string) => {
    const res = await api()
      .post("/auth/login")
      .send({ email, password })
      .expect(200);
    return (res.body as { accessToken: string }).accessToken;
  };

  beforeAll(async () => {
    ({ app, sentMail } = await createTestApp());
    prisma = app.get(PrismaService);
    const passwordHash = await hashPassword(password);
    const admin = await prisma.user.create({
      data: {
        name: "Admin e2e",
        email: `admin-${tag}@example.com`,
        passwordHash,
        role: "ADMIN",
      },
    });
    const staff = await prisma.user.create({
      data: {
        name: "Barbero e2e",
        email: `barbero-${tag}@example.com`,
        passwordHash,
        role: "STAFF",
      },
    });
    ids.users.push(admin.id, staff.id);
    const hours = {
      create: { dayOfWeek: dayOfWeek(date), startMinute: 600, endMinute: 720 },
    };
    ownPro = (
      await prisma.professional.create({
        data: { name: `Propio ${tag}`, userId: staff.id, workingHours: hours },
      })
    ).id;
    otherPro = (
      await prisma.professional.create({
        data: { name: `Otro ${tag}`, workingHours: hours },
      })
    ).id;
    ids.pros.push(ownPro, otherPro);
    serviceId = (
      await prisma.service.create({
        data: {
          name: `Corte e2e ${tag}`,
          durationMinutes: 30,
          priceCents: 4000,
        },
      })
    ).id;
    ids.services.push(serviceId);
  });

  afterAll(async () => {
    await prisma.booking.deleteMany({
      where: {
        OR: [
          { professionalId: { in: ids.pros } },
          { serviceId: { in: ids.services } },
        ],
      },
    });
    await prisma.professional.deleteMany({ where: { id: { in: ids.pros } } });
    await prisma.service.deleteMany({ where: { id: { in: ids.services } } });
    await prisma.user.deleteMany({ where: { id: { in: ids.users } } });
    await app.close();
  });

  describe("inicio de sesión", () => {
    it("rechaza una contraseña incorrecta sin decir si el correo existe", async () => {
      const wrong = await api()
        .post("/auth/login")
        .send({ email: `admin-${tag}@example.com`, password: "otra" })
        .expect(401);
      const unknown = await api()
        .post("/auth/login")
        .send({ email: `nadie-${tag}@example.com`, password: "otra" })
        .expect(401);
      expect(wrong.body).toMatchObject({
        message: "Correo o contraseña incorrectos.",
      });
      expect(unknown.body).toEqual(wrong.body);
    });

    it("entrega un token y /auth/me dice quién es", async () => {
      adminToken = await login(`ADMIN-${tag}@example.com`); // sin importar mayúsculas
      staffToken = await login(`barbero-${tag}@example.com`);
      const me = await api().get("/auth/me").set(as(staffToken)).expect(200);
      expect(me.body).toMatchObject({
        role: "STAFF",
        professionalId: ownPro,
      });
    });

    it("sin token, las rutas del panel responden 401", async () => {
      const res = await api()
        .get("/bookings")
        .query({ from: date, to: date })
        .expect(401);
      expect(res.body).toMatchObject({
        message: "Inicia sesión para continuar.",
      });
      await api().get("/dashboard/summary").expect(401);
      await api().get("/auth/me").set(as("token-inventado")).expect(401);
    });

    it("un barbero no puede administrar servicios", async () => {
      await api()
        .post("/services")
        .set(as(staffToken))
        .send({ name: "Nuevo", durationMinutes: 30, priceCents: 1000 })
        .expect(403);
    });
  });

  describe("servicios", () => {
    let created: string;

    it("crea, valida y edita", async () => {
      const bad = await api()
        .post("/services")
        .set(as(adminToken))
        .send({ name: "Tinte", durationMinutes: 20, priceCents: -5 })
        .expect(400);
      expect((bad.body as { message: string[] }).message).toEqual(
        expect.arrayContaining([
          expect.stringContaining("de 15 en 15 minutos"),
          expect.stringContaining("no puede ser negativo"),
        ]),
      );

      const res = await api()
        .post("/services")
        .set(as(adminToken))
        .send({ name: `Tinte ${tag}`, durationMinutes: 45, priceCents: 6000 })
        .expect(201);
      created = (res.body as { id: string }).id;
      ids.services.push(created);

      const edited = await api()
        .patch(`/services/${created}`)
        .set(as(adminToken))
        .send({ priceCents: 6500, active: false })
        .expect(200);
      expect(edited.body).toMatchObject({ priceCents: 6500, active: false });
    });

    it("la web no ve los inactivos; el panel sí, si los pide", async () => {
      const web = await api().get("/services").expect(200);
      const panel = await api()
        .get("/services")
        .query({ includeInactive: "true" })
        .set(as(adminToken))
        .expect(200);
      const names = (r: request.Response) =>
        (r.body as { id: string }[]).map((s) => s.id);
      expect(names(web)).not.toContain(created);
      expect(names(panel)).toContain(created);
    });

    it("borrar uno sin citas lo elimina", async () => {
      const res = await api()
        .delete(`/services/${created}`)
        .set(as(adminToken))
        .expect(200);
      expect(res.body).toEqual({ result: "deleted" });
    });
  });

  describe("horarios y días libres", () => {
    it("rechaza tramos que se superponen", async () => {
      const res = await api()
        .put(`/professionals/${otherPro}/working-hours`)
        .set(as(adminToken))
        .send({
          ranges: [
            { dayOfWeek: 1, startMinute: 600, endMinute: 780 },
            { dayOfWeek: 1, startMinute: 720, endMinute: 900 },
          ],
        })
        .expect(400);
      expect((res.body as { message: string[] }).message.join()).toContain(
        "se superponen",
      );
    });

    it("reemplaza el horario semanal", async () => {
      const ranges = [
        { dayOfWeek: dayOfWeek(date), startMinute: 600, endMinute: 720 },
        { dayOfWeek: dayOfWeek(date), startMinute: 780, endMinute: 900 },
      ];
      const res = await api()
        .put(`/professionals/${otherPro}/working-hours`)
        .set(as(adminToken))
        .send({ ranges })
        .expect(200);
      expect(res.body).toHaveLength(2);
    });

    it("un barbero carga su día libre, no el de otro", async () => {
      const body = {
        startsAt: at(11).toISOString(),
        endsAt: at(12).toISOString(),
        reason: "Cita médica",
      };
      await api()
        .post(`/professionals/${otherPro}/time-off`)
        .set(as(staffToken))
        .send(body)
        .expect(403);
      const res = await api()
        .post(`/professionals/${ownPro}/time-off`)
        .set(as(staffToken))
        .send(body)
        .expect(201);
      expect(res.body).toMatchObject({
        timeOff: { reason: "Cita médica" },
        conflictingBookings: [],
      });

      const detail = await api()
        .get(`/professionals/${ownPro}`)
        .set(as(staffToken))
        .expect(200);
      expect((detail.body as { timeOff: unknown[] }).timeOff).toHaveLength(1);
    });
  });

  describe("citas", () => {
    let bookingId: string;

    it("un barbero reserva en su agenda sin elegir profesional", async () => {
      const res = await api()
        .post("/bookings")
        .set(as(staffToken))
        .send({ serviceId, start: at(10).toISOString(), ...client })
        .expect(201);
      const body = res.body as { id: string; professional: { id: string } };
      expect(body.professional.id).toBe(ownPro);
      bookingId = body.id;
    });

    it("la agenda del barbero es solo la suya", async () => {
      await api()
        .get("/bookings")
        .query({ from: date, to: date, professionalId: otherPro })
        .set(as(staffToken))
        .expect(403);
      const res = await api()
        .get("/bookings")
        .query({ from: date, to: date })
        .set(as(staffToken))
        .expect(200);
      const list = res.body as {
        professional: { id: string };
        clientPhone: string;
        time: string;
        endTime: string;
      }[];
      expect(list.every((b) => b.professional.id === ownPro)).toBe(true);
      expect(list[0]).toMatchObject({
        clientPhone: "912 345 678",
        time: "10:00",
        endTime: "10:30",
      });
    });

    it("no se puede mover a un horario bloqueado por un día libre", async () => {
      await api()
        .patch(`/bookings/${bookingId}`)
        .set(as(adminToken))
        .send({ start: at(11).toISOString() })
        .expect(409);
    });

    it("mover a otro profesional y horario avisa al cliente", async () => {
      sentMail.mockClear();
      const res = await api()
        .patch(`/bookings/${bookingId}`)
        .set(as(adminToken))
        .send({ start: at(11, 30).toISOString(), professionalId: otherPro })
        .expect(200);
      expect(res.body).toMatchObject({
        time: "11:30",
        professional: { id: otherPro },
      });
      await vi.waitFor(() => expect(sentMail).toHaveBeenCalledTimes(1));
      expect(sentMail.mock.calls[0][0].subject).toContain(
        "Cambiamos el horario",
      );
    });

    it("ahora el barbero ya no puede tocarla", async () => {
      await api()
        .patch(`/bookings/${bookingId}`)
        .set(as(staffToken))
        .send({ status: "CANCELLED" })
        .expect(403);
    });

    it("no se marca como atendida antes de la hora", async () => {
      const res = await api()
        .patch(`/bookings/${bookingId}`)
        .set(as(adminToken))
        .send({ status: "DONE" })
        .expect(409);
      expect(res.body).toMatchObject({
        message: "Todavía no llega la hora de la cita: márcala cuando empiece.",
      });
    });

    it("no se cambia estado y horario a la vez", async () => {
      await api()
        .patch(`/bookings/${bookingId}`)
        .set(as(adminToken))
        .send({ status: "CANCELLED", start: at(10).toISOString() })
        .expect(400);
    });

    it("cancelar avisa al cliente y se puede reactivar", async () => {
      sentMail.mockClear();
      await api()
        .patch(`/bookings/${bookingId}`)
        .set(as(adminToken))
        .send({ status: "CANCELLED" })
        .expect(200);
      await vi.waitFor(() => expect(sentMail).toHaveBeenCalledTimes(1));
      expect(sentMail.mock.calls[0][0].subject).toContain("cancelada");

      const res = await api()
        .patch(`/bookings/${bookingId}`)
        .set(as(adminToken))
        .send({ status: "CONFIRMED" })
        .expect(200);
      expect(res.body).toMatchObject({
        status: "CONFIRMED",
        cancelledAt: null,
      });
    });

    it("no se reactiva si otra cita ocupó el horario", async () => {
      await api()
        .patch(`/bookings/${bookingId}`)
        .set(as(adminToken))
        .send({ status: "CANCELLED" })
        .expect(200);
      await api()
        .post("/bookings")
        .set(as(adminToken))
        .send({
          serviceId,
          professionalId: otherPro,
          start: at(11, 30).toISOString(),
          ...client,
        })
        .expect(201);
      await api()
        .patch(`/bookings/${bookingId}`)
        .set(as(adminToken))
        .send({ status: "CONFIRMED" })
        .expect(409);
    });

    it("una cita que ya pasó se puede marcar como no-show", async () => {
      const yesterday = addDays(todayInZone(), -1);
      const past = await prisma.booking.create({
        data: {
          serviceId,
          professionalId: ownPro,
          ...client,
          startsAt: zonedToUtc(yesterday, 600),
          endsAt: zonedToUtc(yesterday, 630),
          priceCents: 4000,
          cancelToken: randomBytes(24).toString("base64url"),
        },
      });
      const res = await api()
        .patch(`/bookings/${past.id}`)
        .set(as(staffToken))
        .send({ status: "NO_SHOW" })
        .expect(200);
      expect(res.body).toMatchObject({ status: "NO_SHOW" });
    });

    it("borrar un servicio con citas lo desactiva", async () => {
      const res = await api()
        .delete(`/services/${serviceId}`)
        .set(as(adminToken))
        .expect(200);
      expect(res.body).toEqual({ result: "deactivated" });
    });
  });

  describe("resumen", () => {
    it("el administrador ve todo el equipo", async () => {
      const res = await api()
        .get("/dashboard/summary")
        .query({ date })
        .set(as(adminToken))
        .expect(200);
      const body = res.body as {
        date: string;
        week: { from: string; to: string; estimatedIncomeCents: number };
        byProfessional: { id: string; estimatedIncomeCents: number }[];
        topService: { name: string } | null;
      };
      expect(body.date).toBe(date);
      expect(body.week.to).toBe(addDays(body.week.from, 6));
      // La cita confirmada de 11:30 con el otro profesional suma S/ 40.
      expect(
        body.byProfessional.find((p) => p.id === otherPro)
          ?.estimatedIncomeCents,
      ).toBe(4000);
      expect(body.topService).not.toBeNull();
    });

    it("el barbero solo ve lo suyo", async () => {
      const res = await api()
        .get("/dashboard/summary")
        .query({ date })
        .set(as(staffToken))
        .expect(200);
      const body = res.body as { byProfessional: { id: string }[] };
      expect(body.byProfessional.map((p) => p.id)).toEqual([ownPro]);
    });
  });
});
