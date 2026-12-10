import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { NEGOCIO } from "@/lib/negocio";

// Imagen que se ve al compartir la web en WhatsApp o redes.
// Se genera una sola vez al compilar.

export const alt =
  "Barbería Filo: un barbero atiende a un cliente. Reserva tu corte en Barranco en menos de un minuto.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Fuentes y foto se leen al cargar el módulo, como en la guía de Next.js.
const [titulos, texto, foto] = await Promise.all([
  readFile(
    join(process.cwd(), "assets/fuentes", "fraunces-latin-600-normal.woff"),
  ),
  readFile(
    join(process.cwd(), "assets/fuentes", "geist-sans-latin-500-normal.woff"),
  ),
  readFile(join(process.cwd(), "public/fotos", "portada.jpg")),
]);

export default function Image() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        position: "relative",
        backgroundColor: "#211a14",
        fontFamily: "Geist",
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse no usa next/image */}
      <img
        src={`data:image/jpeg;base64,${foto.toString("base64")}`}
        alt=""
        width={1200}
        height={630}
        style={{ position: "absolute", objectFit: "cover", opacity: 0.5 }}
      />
      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          backgroundImage:
            "linear-gradient(90deg, #211a14 0%, rgba(33,26,20,0.85) 45%, rgba(33,26,20,0.1) 100%)",
        }}
      />
      <div
        style={{
          position: "relative",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "0 80px",
          width: 760,
          color: "#f6f0e7",
        }}
      >
        <div
          style={{
            fontSize: 26,
            letterSpacing: 6,
            textTransform: "uppercase",
            color: "#e0a36c",
          }}
        >
          {`${NEGOCIO.distrito} · ${NEGOCIO.ciudad}`}
        </div>
        <div
          style={{
            fontFamily: "Fraunces",
            fontSize: 92,
            lineHeight: 1.02,
            marginTop: 18,
          }}
        >
          {NEGOCIO.nombre}
        </div>
        <div
          style={{ fontSize: 36, marginTop: 24, lineHeight: 1.3, opacity: 0.9 }}
        >
          Elige servicio, barbero y hora. Reserva en menos de un minuto.
        </div>
        <div
          style={{
            display: "flex",
            marginTop: 40,
            padding: "16px 28px",
            borderRadius: 14,
            backgroundColor: "#a8572a",
            fontSize: 30,
            alignSelf: "flex-start",
          }}
        >
          Reservar cita →
        </div>
      </div>
    </div>,
    {
      ...size,
      fonts: [
        { name: "Fraunces", data: titulos, weight: 600, style: "normal" },
        { name: "Geist", data: texto, weight: 500, style: "normal" },
      ],
    },
  );
}
