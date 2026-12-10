import { cacheLife } from "next/cache";
import { pedir, type Profesional, type Servicio } from "./api";

/** Servicios y equipo, guardados en caché unos minutos: cambian poco. */
async function catalogoEnCache() {
  "use cache";
  cacheLife("minutes");
  // Si la API falla, el error sale de aquí y no se guarda en la caché.
  const [servicios, profesionales] = await Promise.all([
    pedir<Servicio[]>("/services"),
    pedir<Profesional[]>("/professionals"),
  ]);
  return { servicios, profesionales };
}

/** El catálogo, o null si la API no responde (la página muestra un aviso). */
export async function obtenerCatalogo() {
  try {
    return await catalogoEnCache();
  } catch {
    return null;
  }
}
