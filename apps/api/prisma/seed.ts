// Carga los datos de ejemplo (npm run db:seed). Borra todo antes de crear,
// así que se puede correr las veces que haga falta.
import { PrismaPg } from "@prisma/adapter-pg";
import { config } from "dotenv";
import { loadDemoData } from "../src/demo/demo-data.js";
import { PrismaClient } from "../src/generated/prisma/client.js";

config({ path: [".env", "../../.env"], quiet: true });

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("Falta DATABASE_URL en el .env");
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});

// Contraseña de los usuarios de prueba del panel.
const password = process.env.SEED_PASSWORD ?? "filo-demo-2026";

try {
  const summary = await prisma.$transaction(
    (tx) => loadDemoData(tx, password),
    { timeout: 60_000 },
  );
  console.log(
    `Listo: datos de la semana del ${summary.week}, con ${summary.bookings} citas`,
    summary.byStatus,
  );
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
