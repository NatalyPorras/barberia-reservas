import type { Metadata } from "next";
import { NEGOCIO } from "./negocio";

export const ALT_IMAGEN_OG =
  "Barbería Filo: un barbero atiende a un cliente. Reserva tu corte en Barranco en menos de un minuto.";

/**
 * Campos de Open Graph que comparten todas las páginas. Next reemplaza el
 * objeto `openGraph` completo cuando una página define el suyo, así que cada
 * página pública lo esparce y agrega su `url`.
 */
export const OPEN_GRAPH = {
  siteName: NEGOCIO.nombre,
  locale: "es_PE",
  type: "website",
  images: [
    { url: "/opengraph-image", width: 1200, height: 630, alt: ALT_IMAGEN_OG },
  ],
} satisfies Metadata["openGraph"];
