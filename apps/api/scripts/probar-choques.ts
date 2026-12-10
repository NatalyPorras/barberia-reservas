// Prueba de choques contra una API publicada (PostgreSQL real, varias conexiones):
// manda varias reservas al mismo tiempo para el mismo horario y revisa que
// entre una sola. Después cancela esa cita para dejar la agenda como estaba.
//
//   npm run probar:choques -w api -- https://tu-api.up.railway.app
//
// Son 8 reservas: el límite de la API es 10 por minuto por persona.

const base = (process.argv[2] ?? "http://localhost:4000").replace(/\/$/, "");
const INTENTOS = 8;

type Servicio = { id: string; name: string };
type Profesional = { id: string; name: string };
type Dias = {
  days: { date: string; slots: { start: string; time: string }[] }[];
};

async function pedir<T>(ruta: string, init?: RequestInit): Promise<T> {
  const res = await fetch(base + ruta, {
    ...init,
    headers: { "content-type": "application/json" },
  });
  if (!res.ok) throw new Error(`${ruta}: ${res.status} ${await res.text()}`);
  return (await res.json()) as T;
}

const [servicio] = await pedir<Servicio[]>("/services");
const [profesional] = await pedir<Profesional[]>("/professionals");
const desde = new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10);
const { days } = await pedir<Dias>(
  `/availability/days?serviceId=${servicio.id}&professionalId=${profesional.id}&from=${desde}&days=7`,
);
const dia = days.find((d) => d.slots.length > 0);
if (!dia) throw new Error("No hay horarios libres en la próxima semana.");
const horario = dia.slots[0];

console.log(
  `${INTENTOS} reservas a la vez: ${servicio.name} con ${profesional.name}, ${dia.date} ${horario.time}`,
);

const respuestas = await Promise.all(
  Array.from({ length: INTENTOS }, (_, i) =>
    fetch(`${base}/bookings`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        serviceId: servicio.id,
        professionalId: profesional.id,
        start: horario.start,
        clientName: `Prueba de choques ${i + 1}`,
        clientPhone: "900 000 000",
        clientEmail: `choques-${i + 1}@example.com`,
      }),
    }),
  ),
);

const cuenta: Record<number, number> = {};
let token: string | undefined;
for (const res of respuestas) {
  cuenta[res.status] = (cuenta[res.status] ?? 0) + 1;
  if (res.status === 201) {
    token = ((await res.json()) as { cancelToken: string }).cancelToken;
  }
}
console.log("Respuestas:", cuenta);

if (token) {
  await pedir(`/bookings/cancel/${token}`, { method: "POST" });
  console.log("La cita que entró quedó cancelada.");
}

const ok = cuenta[201] === 1 && cuenta[409] === INTENTOS - 1;
console.log(
  ok
    ? "Bien: entró una sola reserva y las demás recibieron 409."
    : cuenta[429]
      ? "La API frenó las reservas (429, límite por persona): espera un minuto y vuelve a correrla."
      : "Algo no cuadra: revisa las respuestas.",
);
process.exitCode = ok ? 0 : 1;
