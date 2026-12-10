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
npm run db:migrate # crea las tablas
npm run db:seed    # equipo, servicios, horarios y citas de esta semana y la siguiente
npm run dev        # API en http://localhost:4000 y web en http://localhost:3000
```

| Comando                   | Qué hace                                                                   |
| ------------------------- | -------------------------------------------------------------------------- |
| `npm run dev`             | Levanta la API y la web a la vez                                           |
| `npm run build`           | Compila las dos apps                                                       |
| `npm run lint`            | ESLint en las dos apps                                                     |
| `npm run typecheck`       | Revisa los tipos de TypeScript                                             |
| `npm test`                | Tests unitarios (disponibilidad, hora de Lima, contraseñas)                |
| `npm run test:e2e`        | Tests contra la base local: reservas simultáneas, cancelación y validación |
| `npm run format`          | Formatea todo con Prettier                                                 |
| `npm run db:local`        | Levanta la base de datos local (`prisma dev`)                              |
| `npm run db:migrate`      | Aplica las migraciones (y crea una nueva si cambiaste el esquema)          |
| `npm run db:seed`         | Borra los datos y carga los de ejemplo                                     |
| `npm run db:reset`        | Borra la base, aplica las migraciones y corre el seed                      |
| `npm run db -- <comando>` | Cualquier comando de Prisma, por ejemplo `npm run db -- studio`            |

## Web

| Página              | Qué hay                                                                                       |
| ------------------- | --------------------------------------------------------------------------------------------- |
| `/`                 | Portada, servicios con precio, equipo con fotos, horario y dirección                          |
| `/reservar`         | Reserva en 4 pasos: servicio → profesional → día y hora → datos. Solo muestra horarios libres |
| `/cancelar/[token]` | El enlace del correo: muestra la cita y permite cancelarla                                    |

La web llama a la API en `NEXT_PUBLIC_API_URL`. Si el puerto 3000 está ocupado, `npm run dev -w web -- --port 3300` y agrega ese origen a `WEB_URL` (separado por coma) para que la API lo acepte.

### Panel (`/panel`)

| Página               | Quién                             | Qué hay                                                                                                     |
| -------------------- | --------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `/panel/entrar`      | Todos                             | Inicio de sesión, con botones para las cuentas de prueba                                                    |
| `/panel`             | Todos                             | Resumen: citas de hoy, ingreso estimado de la semana, servicio más pedido, inasistencias y lo que sigue hoy |
| `/panel/agenda`      | Todos                             | Agenda por día (todo el equipo) o por semana (un profesional). Crear, mover, cancelar y marcar citas        |
| `/panel/servicios`   | Administración                    | Crear, editar, activar o desactivar y borrar servicios                                                      |
| `/panel/equipo`      | Administración                    | Perfiles del equipo                                                                                         |
| `/panel/equipo/[id]` | Administración o el mismo barbero | Horario semanal por tramos y días libres; avisa si un día libre choca con citas                             |

El navegador inicia sesión directo con la API (así el límite de intentos cuenta por persona) y el token queda en una cookie `httpOnly` de la web; desde ahí las páginas y las Server Actions llaman a la API. Un barbero solo ve y gestiona lo suyo: la API lo exige y el panel oculta lo demás.

## API

Todas las fechas de calendario son días de Lima (`AAAA-MM-DD`); los instantes van en ISO 8601. Las rutas del panel piden el token de `POST /auth/login` en la cabecera `Authorization: Bearer <token>`.

| Ruta                                                            | Quién              | Qué hace                                                                      |
| --------------------------------------------------------------- | ------------------ | ----------------------------------------------------------------------------- |
| `POST /auth/login` · `GET /auth/me`                             | Público · sesión   | Inicia sesión (5 intentos por minuto) y dice quién eres                       |
| `GET /services` · `GET /professionals`                          | Público            | Lo activo; el panel puede pedir también lo inactivo (`?includeInactive=true`) |
| `POST` · `PATCH` · `DELETE /services/:id`                       | Administración     | CRUD; borrar algo con citas lo desactiva                                      |
| `POST` · `PATCH` · `DELETE /professionals/:id`                  | Administración     | CRUD y vínculo con un usuario del panel                                       |
| `PUT /professionals/:id/working-hours`                          | Administración     | Reemplaza el horario semanal                                                  |
| `POST /professionals/:id/time-off` · `DELETE /time-off/:id`     | Sesión (su agenda) | Días libres; avisa qué citas caen dentro                                      |
| `GET /availability?serviceId=&professionalId=&date=`            | Público            | Horarios libres cada 15 minutos (`professionalId` vacío = cualquiera)         |
| `GET /availability/days?serviceId=&professionalId=&from=&days=` | Público            | Lo mismo para varios días seguidos (hasta 14) en una sola consulta            |
| `POST /bookings`                                                | Público o sesión   | Reserva en una transacción; envía la confirmación                             |
| `GET /bookings?from=&to=`                                       | Sesión (su agenda) | Agenda con datos de contacto                                                  |
| `PATCH /bookings/:id`                                           | Sesión (su agenda) | Mover, cancelar o marcar atendida / no-show; avisa al cliente                 |
| `GET` · `POST /bookings/cancel/:token`                          | Público            | Ver y cancelar desde el enlace del correo                                     |
| `GET /dashboard/summary?date=`                                  | Sesión             | Citas de hoy, ingreso estimado de la semana y servicio más pedido             |

Un barbero (rol STAFF) solo ve y cambia su propia agenda.

## Calidad

Lighthouse en modo celular, sobre el build de producción:

| Página          | Rendimiento | Accesibilidad | Buenas prácticas | SEO |
| --------------- | ----------- | ------------- | ---------------- | --- |
| `/`             | 97          | 100           | 100              | 100 |
| `/reservar`     | 93          | 100           | 100              | 100 |
| `/panel/entrar` | 99          | 100           | 100              | —   |

El panel y `/cancelar` llevan `noindex` a propósito, por eso no cuentan en SEO. Una reserva desde el celular son 6 toques y 3 campos (nombre, celular y correo, con autocompletado); la app solo espera unos 150 ms por los horarios y otro tanto al confirmar.

## Correo

La API usa el primer proveedor que encuentre en el `.env`: Resend (`RESEND_API_KEY`) o SMTP (`SMTP_HOST`, por ejemplo Gmail con una contraseña de aplicación). Sin ninguno, los correos se muestran en la consola de la API, con el enlace para cancelar.

## Usuarios de prueba del panel

Los crea el seed, con la contraseña de `SEED_PASSWORD` (por defecto `filo-demo-2026`):

| Correo                  | Rol                                  |
| ----------------------- | ------------------------------------ |
| `admin@barberiafilo.pe` | Administración: todo el panel        |
| `diego@barberiafilo.pe` | Barbero: su agenda y sus días libres |

Las citas del seed se calculan desde el día en que se corre, así que la agenda siempre muestra la semana actual.
