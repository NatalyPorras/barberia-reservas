import type { MetadataRoute } from "next";
import { URL_SITIO } from "@/lib/negocio";

export default function robots(): MetadataRoute.Robots {
  return {
    // El panel y los enlaces para cancelar son privados.
    rules: { userAgent: "*", allow: "/", disallow: ["/panel", "/cancelar/"] },
    sitemap: new URL("/sitemap.xml", URL_SITIO).href,
  };
}
