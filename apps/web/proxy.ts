import { type NextRequest, NextResponse } from "next/server";

// Revisión rápida antes de mostrar el panel: sin cookie de sesión, a entrar.
// La validez del token la comprueba la API en cada pedido.
export function proxy(request: NextRequest) {
  if (!request.cookies.has("filo_sesion")) {
    const entrar = new URL("/panel/entrar", request.url);
    if (request.nextUrl.pathname !== "/panel") {
      entrar.searchParams.set("volver", request.nextUrl.pathname);
    }
    return NextResponse.redirect(entrar);
  }
}

export const config = {
  matcher: ["/panel", "/panel/((?!entrar).*)"],
};
