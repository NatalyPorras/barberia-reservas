// Datos fijos de la barbería (inventada). Los servicios y el equipo vienen de la API.
export const NEGOCIO = {
  nombre: "Barbería Filo",
  lema: "Cortes con oficio en Barranco",
  descripcion:
    "Barbería en Barranco, Lima. Corte, barba y afeitado clásico. Reserva en línea en menos de un minuto.",
  direccion: "Jr. Colina 108, Barranco, Lima",
  distrito: "Barranco",
  ciudad: "Lima",
  telefono: "987 654 321",
  whatsapp: "51987654321",
  instagram: "barberiafilo",
  horario: [
    { dias: "Lunes a viernes", horas: "10:00 – 20:00" },
    { dias: "Sábados", horas: "9:00 – 18:00" },
    { dias: "Domingos", horas: "Cerrado" },
  ],
} as const;

/** Dirección pública de la web: dominio propio, el de Vercel o localhost. */
export const URL_SITIO =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "http://localhost:3000");
