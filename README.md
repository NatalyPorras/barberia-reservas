# Barbería Filo · Reservas

Sistema de citas para una barbería: el cliente reserva desde el celular y el negocio gestiona la agenda desde un panel.

> En construcción. La especificación completa está en [docs/especificacion.md](docs/especificacion.md).

## Estructura

```text
apps/
  web/   Next.js 16: reserva pública y panel
  api/   NestJS 12 + Prisma 7 + PostgreSQL
docs/    especificación
```

## Cómo correrlo en local

Necesitas Node 22.18 o superior.

```bash
npm install
cp .env.example .env
npm run db:local   # levanta PostgreSQL en el puerto 51214, sin instalar nada
npm run dev        # API en http://localhost:4000 y web en http://localhost:3000
```

| Comando                   | Qué hace                                                        |
| ------------------------- | --------------------------------------------------------------- |
| `npm run dev`             | Levanta la API y la web a la vez                                |
| `npm run build`           | Compila las dos apps                                            |
| `npm run lint`            | ESLint en las dos apps                                          |
| `npm run typecheck`       | Revisa los tipos de TypeScript                                  |
| `npm test`                | Corre los tests                                                 |
| `npm run format`          | Formatea todo con Prettier                                      |
| `npm run db:local`        | Levanta la base de datos local (`prisma dev`)                   |
| `npm run db -- <comando>` | Cualquier comando de Prisma, por ejemplo `npm run db -- studio` |
