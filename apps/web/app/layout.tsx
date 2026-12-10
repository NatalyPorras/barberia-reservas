import type { Metadata, Viewport } from "next";
import { Fraunces, Geist } from "next/font/google";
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
  alternates: { canonical: "/" },
  openGraph: {
    url: "/",
    siteName: NEGOCIO.nombre,
    locale: "es_PE",
    type: "website",
  },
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
