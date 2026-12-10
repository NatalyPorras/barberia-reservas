import type { INestApplication } from "@nestjs/common";
import type { ConfigService } from "@nestjs/config";
import request from "supertest";
import type { App } from "supertest/types.js";
import { DemoResetService } from "../src/demo/demo-reset.service.js";
import { PrismaService } from "../src/prisma/prisma.service.js";
import { createTestApp } from "./create-app.js";

// El reinicio de la demo borra la base y carga los datos de ejemplo,
// igual que `npm run db:seed`.
describe("Reinicio de la demo (e2e)", () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  const snapshot = async () => ({
    users: await prisma.user.count(),
    professionals: await prisma.professional.count(),
    services: await prisma.service.count(),
    // Los IDs no cambian entre reinicios: la web los guarda en enlaces y caché.
    ids: [
      ...(await prisma.service.findMany({ select: { id: true } })),
      ...(await prisma.professional.findMany({ select: { id: true } })),
      ...(await prisma.user.findMany({ select: { id: true } })),
    ]
      .map((x) => x.id)
      .sort(),
    bookings: (
      await prisma.booking.findMany({
        select: { clientName: true, startsAt: true, status: true },
        orderBy: [{ startsAt: "asc" }, { clientName: "asc" }],
      })
    ).map((b) => `${b.startsAt.toISOString()} ${b.clientName} ${b.status}`),
  });

  beforeAll(async () => {
    ({ app } = await createTestApp());
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app.close();
  });

  it("carga el equipo, los servicios y citas de la semana", async () => {
    await app.get(DemoResetService).reset("prueba");
    const datos = await snapshot();
    expect(datos).toMatchObject({ users: 2, professionals: 3, services: 4 });
    expect(datos.bookings.length).toBeGreaterThan(50);
  });

  it("da siempre los mismos datos, aunque se corra dos veces seguidas", async () => {
    const antes = await snapshot();
    await prisma.booking.deleteMany({
      where: { clientName: { contains: "a" } },
    });
    await app.get(DemoResetService).reset("prueba");
    expect(await snapshot()).toEqual(antes);
  });

  it("al arrancar, recarga solo si los datos son de otro día", async () => {
    // Como en la demo publicada, con DEMO_RESET=true.
    const demo = new DemoResetService(prisma, {
      get: (key: string, fallback?: string) =>
        key === "DEMO_RESET" ? "true" : fallback,
    } as ConfigService);
    const reset = vi.spyOn(demo, "reset");

    await demo.onApplicationBootstrap();
    expect(reset).not.toHaveBeenCalled();

    await prisma.user.updateMany({
      data: { createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000) },
    });
    await demo.onApplicationBootstrap();
    expect(reset).toHaveBeenCalledWith("datos de otro día al arrancar");
    expect(await prisma.user.count()).toBe(2);
  });

  it("deja entrar con los usuarios de prueba", async () => {
    await request(app.getHttpServer())
      .post("/auth/login")
      .send({
        email: "admin@barberiafilo.pe",
        password: process.env.SEED_PASSWORD ?? "filo-demo-2026",
      })
      .expect(200);
  });
});
