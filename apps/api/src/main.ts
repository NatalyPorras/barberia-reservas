import { ConfigService } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module.js";

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);

  // Solo la web puede llamar a la API desde el navegador.
  app.enableCors({
    origin: config.get<string>("WEB_URL", "http://localhost:3000").split(","),
  });
  app.enableShutdownHooks();

  // API_PORT en local; PORT lo pone el hosting.
  await app.listen(
    config.get<number>("API_PORT") ?? config.get<number>("PORT", 4000),
  );
}
await bootstrap();
