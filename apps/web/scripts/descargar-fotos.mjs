// Descarga las fotos de la web desde Pexels a public/fotos.
// Licencia: uso gratuito, sin atribución obligatoria (https://www.pexels.com/license/).
// Uso: node scripts/descargar-fotos.mjs
import { access, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const CARPETA = fileURLToPath(new URL("../public/fotos/", import.meta.url));
const PESO_MAXIMO = 1024 * 1024;

/** [archivo, id de la foto en Pexels, ancho en píxeles] */
const FOTOS = [
  ["portada", 7518734, 1800],
  ["local", 37764947, 1400],
  ["equipo/diego-salazar", 20302333, 800],
  ["equipo/renzo-quispe", 8552627, 800],
  ["equipo/lucia-paredes", 3993455, 800],
];

let fallos = 0;

for (const [nombre, id, ancho] of FOTOS) {
  const destino = path.join(CARPETA, `${nombre}.jpg`);
  const yaExiste = await access(destino).then(
    () => true,
    () => false,
  );
  if (yaExiste) {
    console.log(`ya estaba  ${nombre}`);
    continue;
  }

  try {
    const url = `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${ancho}`;
    const respuesta = await fetch(url, {
      headers: { accept: "image/jpeg" },
      signal: AbortSignal.timeout(30_000),
    });
    if (!respuesta.ok) throw new Error(`respuesta ${respuesta.status}`);

    const datos = Buffer.from(await respuesta.arrayBuffer());
    if (datos[0] !== 0xff || datos[1] !== 0xd8) throw new Error("no es un JPG");
    if (datos.length > PESO_MAXIMO) throw new Error("pesa más de 1 MB");

    await mkdir(path.dirname(destino), { recursive: true });
    await writeFile(destino, datos);
    console.log(`lista      ${nombre} (${Math.round(datos.length / 1024)} KB)`);
  } catch (error) {
    fallos++;
    console.error(
      `FALLÓ      ${nombre}: ${error.cause?.code ?? error.message}`,
    );
  }
}

console.log(
  fallos ? `\nFaltan ${fallos} fotos.` : "\nTodas las fotos están listas.",
);
process.exitCode = fallos ? 1 : 0;
