import { Injectable, OnModuleDestroy } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.js";

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  constructor(config: ConfigService) {
    // La base local de `prisma dev` (PGlite) tiene una sola sesión: con varias
    // conexiones a la vez mezcla las transacciones. En local DATABASE_POOL_MAX=1;
    // un PostgreSQL normal usa el valor por defecto del pool (10).
    const max = Number(config.get<string>("DATABASE_POOL_MAX")) || undefined;
    super({
      adapter: new PrismaPg({
        connectionString: config.getOrThrow<string>("DATABASE_URL"),
        max,
      }),
    });
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
