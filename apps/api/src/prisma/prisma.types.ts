import type { Prisma } from "../generated/prisma/client.js";
import type { PrismaService } from "./prisma.service.js";

/** El cliente normal o el de una transacción: las consultas sirven para los dos. */
export type Db = PrismaService | Prisma.TransactionClient;
