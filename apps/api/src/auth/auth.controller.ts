import {
  Body,
  Controller,
  Get,
  HttpCode,
  Injectable,
  Post,
  UnauthorizedException,
} from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { Throttle } from "@nestjs/throttler";
import { z } from "zod";
import { PrismaService } from "../prisma/prisma.service.js";
import { type AuthUser, CurrentUser, Public } from "./auth.decorators.js";
import type { JwtPayload } from "./auth.guard.js";
import { hashPassword, verifyPassword } from "./password.js";

const loginSchema = z.object({
  email: z
    .string({ error: "Escribe tu correo." })
    .trim()
    .toLowerCase()
    .pipe(z.email("Escribe un correo válido.")),
  password: z
    .string({ error: "Escribe tu contraseña." })
    .min(1, "Escribe tu contraseña.")
    .max(200),
});

const INVALID = "Correo o contraseña incorrectos.";

@Injectable()
export class AuthService {
  // Se compara contra este hash cuando el correo no existe, para que la
  // respuesta tarde lo mismo y no delate qué correos están registrados.
  private readonly dummyHash = hashPassword("contraseña-que-no-existe");

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async login(email: string, password: string) {
    const user = await this.prisma.user.findUnique({
      where: { email },
      include: { professional: { select: { id: true } } },
    });
    const valid = await verifyPassword(
      password,
      user?.passwordHash ?? (await this.dummyHash),
    );
    if (!user || !valid) throw new UnauthorizedException(INVALID);

    const payload: JwtPayload = { sub: user.id };
    return {
      accessToken: await this.jwt.signAsync(payload),
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        professionalId: user.professional?.id ?? null,
      } satisfies AuthUser,
    };
  }
}

@Controller("auth")
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  /** Máximo 5 intentos por minuto desde la misma IP. */
  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post("login")
  @HttpCode(200)
  login(@Body({ schema: loginSchema }) body: z.output<typeof loginSchema>) {
    return this.auth.login(body.email, body.password);
  }

  @Get("me")
  me(@CurrentUser() user: AuthUser) {
    return user;
  }
}
