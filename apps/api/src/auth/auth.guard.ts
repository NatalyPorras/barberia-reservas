import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { JwtService } from "@nestjs/jwt";
import type { Role } from "../generated/prisma/client.js";
import { PrismaService } from "../prisma/prisma.service.js";
import {
  type AuthRequest,
  type AuthUser,
  IS_PUBLIC,
  ROLES,
} from "./auth.decorators.js";

export interface JwtPayload {
  sub: string;
}

/**
 * Guardia global: toda ruta exige sesión salvo las marcadas con @Public().
 * El usuario se vuelve a leer de la base en cada petición, así un usuario
 * borrado o con otro rol pierde el acceso al instante.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext) {
    const targets = [context.getHandler(), context.getClass()];
    const isPublic = this.reflector.getAllAndOverride<boolean>(
      IS_PUBLIC,
      targets,
    );
    const request = context.switchToHttp().getRequest<AuthRequest>();
    request.user = await this.userFromToken(request, !isPublic);

    if (isPublic) return true;
    if (!request.user) {
      throw new UnauthorizedException("Inicia sesión para continuar.");
    }

    const roles = this.reflector.getAllAndOverride<Role[] | undefined>(
      ROLES,
      targets,
    );
    if (roles && !roles.includes(request.user.role)) {
      throw new ForbiddenException("No tienes permiso para hacer esto.");
    }
    return true;
  }

  private async userFromToken(
    request: AuthRequest,
    required: boolean,
  ): Promise<AuthUser | undefined> {
    const [scheme, token] = request.headers.authorization?.split(" ") ?? [];
    if (scheme !== "Bearer" || !token) return undefined;

    let payload: JwtPayload;
    try {
      payload = await this.jwt.verifyAsync<JwtPayload>(token);
    } catch {
      if (!required) return undefined;
      throw new UnauthorizedException(
        "Tu sesión venció. Inicia sesión de nuevo.",
      );
    }

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        professional: { select: { id: true } },
      },
    });
    if (!user) return undefined;
    const { professional, ...rest } = user;
    return { ...rest, professionalId: professional?.id ?? null };
  }
}
