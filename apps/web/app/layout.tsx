import type { Metadata, Viewport } from "next";
import { Fraunces, Geist } from "next/font/google";
import { OPEN_GRAPH } from "@/lib/metadatos";
import { NEGOCIO, URL_SITIO } from "@/lib/negocio";
import "./globals.css";

const titulos = Fraunces({
  variable: "--fuente-titulos",
  subsets: ["latin"],
  axes: ["opsz"],
});

const texto = Geist({
  variable: "--fuente-texto",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(URL_SITIO),
  title: {
    default: `${NEGOCIO.nombre} · Reserva tu corte en Barranco`,
    template: `%s · ${NEGOCIO.nombre}`,
  },
  description: NEGOCIO.descripcion,
  // Sin canonical ni og:url aquí: cada página pública pone los suyos, y las
  // privadas (panel, cancelar) no deben decir que son la portada.
  openGraph: OPEN_GRAPH,
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: "#f8f4ee",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${titulos.variable} ${texto.variable}`}>
      <body className="flex min-h-svh flex-col antialiased">{children}</body>
    </html>
  );
}
