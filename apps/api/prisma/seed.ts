// Datos de ejemplo de Barbería Filo: equipo, servicios, horarios, días libres
// y citas de esta semana y la siguiente, calculadas a partir de hoy (hora de Lima).
// Borra todo antes de crear, así que se puede correr las veces que haga falta.
import { randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { config } from "dotenv";
import { hashPassword } from "../src/auth/password.js";
import {
  addDays,
  dayOfWeek,
  startOfWeek,
  todayInZone,
  zonedToUtc,
} from "../src/common/business-time.js";
import {
  BookingStatus,
  Prisma,
  PrismaClient,
  Role,
} from "../src/generated/prisma/client.js";

config({ path: [".env", "../../.env"], quiet: true });

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("Falta DATABASE_URL en el .env");
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});

// Contraseña de los usuarios de prueba del panel.
const SEED_PASSWORD = process.env.SEED_PASSWORD ?? "filo-demo-2026";

// Números pseudoaleatorios con semilla fija: el seed da siempre la misma agenda.
function seededRandom(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const random = seededRandom(2026);
const pick = <T>(items: readonly T[]) =>
  items[Math.floor(random() * items.length)];

const h = (hour: number, minute = 0) => hour * 60 + minute;

const SERVICES = [
  {
    key: "corte",
    name: "Corte clásico",
    description: "Corte a tijera o máquina, lavado y peinado con producto.",
    durationMinutes: 30,
    priceCents: 3500,
    weight: 5,
  },
  {
    key: "barba",
    name: "Arreglo de barba",
    description: "Perfilado con navaja, toalla caliente y aceite hidratante.",
    durationMinutes: 30,
    priceCents: 2500,
    weight: 3,
  },
  {
    key: "combo",
    name: "Corte + barba",
    description: "El servicio completo: corte, barba y masaje facial corto.",
    durationMinutes: 60,
    priceCents: 5500,
    weight: 4,
  },
  {
    key: "afeitado",
    name: "Afeitado clásico",
    description: "Afeitado a navaja con espuma caliente y bálsamo.",
    durationMinutes: 45,
    priceCents: 4000,
    weight: 1,
  },
] as const;

// Tramos por día de la semana (0 = domingo). La barbería no abre los domingos.
type Schedule = Partial<Record<number, [number, number][]>>;

const TEAM: {
  key: string;
  name: string;
  photo: string;
  bio: string;
  schedule: Schedule;
}[] = [
  {
    key: "diego",
    name: "Diego Salazar",
    photo: "diego-salazar",
    bio: "Fundó Filo en 2019. Especialista en degradados y cortes clásicos.",
    schedule: {
      1: [
        [h(10), h(14)],
        [h(15), h(20)],
      ],
      2: [
        [h(10), h(14)],
        [h(15), h(20)],
      ],
      3: [
        [h(10), h(14)],
        [h(15), h(20)],
      ],
      4: [
        [h(10), h(14)],
        [h(15), h(20)],
      ],
      5: [
        [h(10), h(14)],
        [h(15), h(20)],
      ],
      6: [[h(9), h(15)]],
    },
  },
  {
    key: "renzo",
    name: "Renzo Quispe",
    photo: "renzo-quispe",
    bio: "Barbas y afeitado a navaja. Doce años de oficio en Barranco.",
    schedule: {
      2: [
        [h(11), h(15)],
        [h(16), h(20)],
      ],
      3: [
        [h(11), h(15)],
        [h(16), h(20)],
      ],
      4: [
        [h(11), h(15)],
        [h(16), h(20)],
      ],
      5: [
        [h(11), h(15)],
        [h(16), h(20)],
      ],
      6: [[h(10), h(18)]],
    },
  },
  {
    key: "lucia",
    name: "Lucía Paredes",
    photo: "lucia-paredes",
    bio: "Cortes modernos, texturizados y diseño con máquina.",
    schedule: {
      1: [[h(10), h(19)]],
      3: [[h(10), h(19)]],
      4: [[h(10), h(19)]],
      5: [[h(12), h(20)]],
      6: [[h(9), h(17)]],
    },
  },
];

const FIRST_NAMES = [
  "Andrés",
  "Bruno",
  "Carlos",
  "Daniel",
  "Eduardo",
  "Fernando",
  "Gonzalo",
  "Hugo",
  "Iván",
  "Jorge",
  "Kevin",
  "Luis",
  "Martín",
  "Nicolás",
  "Óscar",
  "Pablo",
  "Raúl",
  "Sebastián",
  "Tomás",
  "Valeria",
  "Camila",
  "Mateo",
  "Joaquín",
  "Rodrigo",
  "Álvaro",
  "Gabriel",
  "Piero",
  "Franco",
];
const LAST_NAMES = [
  "Rojas",
  "Flores",
  "Huamán",
  "Torres",
  "Vargas",
  "Castillo",
  "Mendoza",
  "Chávez",
  "Ramírez",
  "Gutiérrez",
  "Espinoza",
  "Ríos",
  "Cárdenas",
  "Soto",
  "Delgado",
  "Paredes",
  "Villanueva",
  "Aguilar",
  "Benavides",
  "Zúñiga",
];

function emailFor(first: string, last: string) {
  const plain = `${first}.${last}`
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
  return `${plain}@example.com`;
}

function phone() {
  const digits = Array.from({ length: 8 }, () => Math.floor(random() * 10));
  return `9${digits.slice(0, 2).join("")} ${digits.slice(2, 5).join("")} ${digits.slice(5).join("")}`;
}

function weightedService() {
  const total = SERVICES.reduce((sum, s) => sum + s.weight, 0);
  let roll = random() * total;
  for (const service of SERVICES) {
    roll -= service.weight;
    if (roll < 0) return service;
  }
  return SERVICES[0];
}

async function main() {
  const today = todayInZone();
  const monday = startOfWeek(today);
  const now = new Date();
  console.log(`Creando datos para la semana del ${monday} (hoy es ${today}).`);

  // Orden inverso a las relaciones.
  await prisma.booking.deleteMany();
  await prisma.timeOff.deleteMany();
  await prisma.workingHours.deleteMany();
  await prisma.professional.deleteMany();
  await prisma.service.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = await hashPassword(SEED_PASSWORD);
  await prisma.user.create({
    data: {
      name: "Carla Mendoza",
      email: "admin@barberiafilo.pe",
      passwordHash,
      role: Role.ADMIN,
    },
  });
  const diegoUser = await prisma.user.create({
    data: {
      name: "Diego Salazar",
      email: "diego@barberiafilo.pe",
      passwordHash,
      role: Role.STAFF,
    },
  });

  const services = new Map<string, { id: string; priceCents: number }>();
  for (const {
    key,
    name,
    description,
    durationMinutes,
    priceCents,
  } of SERVICES) {
    services.set(
      key,
      await prisma.service.create({
        data: { name, description, durationMinutes, priceCents },
      }),
    );
  }

  const professionals = new Map<string, string>();
  for (const member of TEAM) {
    const professional = await prisma.professional.create({
      data: {
        name: member.name,
        bio: member.bio,
        photoUrl: `/fotos/equipo/${member.photo}.jpg`,
        userId: member.key === "diego" ? diegoUser.id : undefined,
        workingHours: {
          create: Object.entries(member.schedule).flatMap(([day, ranges]) =>
            (ranges ?? []).map(([startMinute, endMinute]) => ({
              dayOfWeek: Number(day),
              startMinute,
              endMinute,
            })),
          ),
        },
      },
    });
    professionals.set(member.key, professional.id);
  }

  // Días libres: uno esta semana, unas horas otro día y vacaciones la próxima.
  const timeOff = [
    {
      key: "renzo",
      startsAt: zonedToUtc(addDays(monday, 3), 0),
      endsAt: zonedToUtc(addDays(monday, 4), 0),
      reason: "Capacitación de barbería clásica",
    },
    {
      key: "diego",
      startsAt: zonedToUtc(addDays(monday, 4), h(15)),
      endsAt: zonedToUtc(addDays(monday, 4), h(17)),
      reason: "Trámite personal",
    },
    {
      key: "lucia",
      startsAt: zonedToUtc(addDays(monday, 9), 0),
      endsAt: zonedToUtc(addDays(monday, 12), 0),
      reason: "Vacaciones",
    },
  ];
  await prisma.timeOff.createMany({
    data: timeOff.map(({ key, ...rest }) => ({
      ...rest,
      professionalId: professionals.get(key)!,
    })),
  });

  // Citas: recorre cada tramo de atención y lo llena a medias, sin choques.
  const bookings: Prisma.BookingCreateManyInput[] = [];
  for (let offset = 0; offset < 14; offset++) {
    const date = addDays(monday, offset);
    const weekday = dayOfWeek(date);
    for (const member of TEAM) {
      const professionalId = professionals.get(member.key)!;
      const blocked = timeOff.filter((t) => t.key === member.key);
      for (const [start, end] of member.schedule[weekday] ?? []) {
        let cursor = start;
        while (cursor < end) {
          if (random() < 0.45) {
            cursor += pick([15, 30, 30, 45]);
            continue;
          }
          const service = weightedService();
          const startsAt = zonedToUtc(date, cursor);
          const endsAt = zonedToUtc(date, cursor + service.durationMinutes);
          const fits = cursor + service.durationMinutes <= end;
          const free = blocked.every(
            (t) => endsAt <= t.startsAt || startsAt >= t.endsAt,
          );
          if (!fits || !free) {
            cursor += 15;
            continue;
          }

          const roll = random();
          const status =
            endsAt <= now
              ? roll < 0.85
                ? BookingStatus.DONE
                : roll < 0.93
                  ? BookingStatus.NO_SHOW
                  : BookingStatus.CANCELLED
              : roll < 0.92
                ? BookingStatus.CONFIRMED
                : BookingStatus.CANCELLED;

          const first = pick(FIRST_NAMES);
          const last = pick(LAST_NAMES);
          const createdAt = new Date(
            Math.min(now.getTime(), startsAt.getTime()) -
              Math.floor(random() * 5 + 1) * 24 * 3600_000,
          );
          bookings.push({
            serviceId: services.get(service.key)!.id,
            professionalId,
            clientName: `${first} ${last}`,
            clientPhone: phone(),
            clientEmail: emailFor(first, last),
            startsAt,
            endsAt,
            priceCents: service.priceCents,
            status,
            cancelToken: randomUUID(),
            cancelledAt:
              status === BookingStatus.CANCELLED ? createdAt : undefined,
            createdAt,
          });
          cursor += service.durationMinutes;
        }
      }
    }
  }
  await prisma.booking.createMany({ data: bookings });

  const byStatus: Record<string, number> = {};
  for (const { status = BookingStatus.CONFIRMED } of bookings) {
    byStatus[status] = (byStatus[status] ?? 0) + 1;
  }
  console.log(
    `Listo: 2 usuarios, ${TEAM.length} profesionales, ${SERVICES.length} servicios, ` +
      `${timeOff.length} días libres y ${bookings.length} citas`,
    byStatus,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
