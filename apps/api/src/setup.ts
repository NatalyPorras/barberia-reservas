import {
  type INestApplication,
  StandardSchemaValidationPipe,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { z } from "zod";

// Mensajes de validación en español cuando un campo no trae uno propio.
z.config(z.locales.es());

/** Configuración común de la app: la usan main.ts y los tests e2e. */
export function configureApp(app: INestApplication) {
  const config = app.get(ConfigService);

  // Valida @Body, @Query y @Param que declaran { schema } con zod.
  app.useGlobalPipes(new StandardSchemaValidationPipe());

  // Solo la web puede llamar a la API desde el navegador.
  app.enableCors({
    origin: config.get<string>("WEB_URL", "http://localhost:3000").split(","),
  });
  app.enableShutdownHooks();
  return app;
}
