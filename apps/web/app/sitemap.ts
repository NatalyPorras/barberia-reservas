import type { MetadataRoute } from "next";
import { URL_SITIO } from "@/lib/negocio";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: new URL("/", URL_SITIO).href, priority: 1 },
    { url: new URL("/reservar", URL_SITIO).href, priority: 0.9 },
  ];
}
