import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import type { App } from "supertest/types.js";
import { AppModule } from "../src/app.module.js";
import { MailService } from "../src/mail/mail.service.js";
import { configureApp } from "../src/setup.js";

/**
 * La misma app que en producción, con la base de datos del .env.
 * Los correos no se envían: quedan en `sentMail` para revisarlos.
 */
export async function createTestApp() {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app: INestApplication<App> = moduleRef.createNestApplication();
  configureApp(app);
  await app.init();
  const sentMail = vi
    .spyOn(app.get(MailService), "send")
    .mockResolvedValue(undefined);
  return { app, sentMail };
}
