# Barbería Filo · Reservas

Sistema de citas para una barbería: el cliente reserva desde el celular en menos de un minuto, sin crear cuenta, y el negocio maneja agenda, equipo y servicios desde un panel. Barbería Filo es un negocio inventado.

## Demo

- Web: https://barberia-filo-lima.vercel.app
- Panel: https://barberia-filo-lima.vercel.app/panel/entrar · los botones de prueba llenan el correo y la contraseña
- API: https://barberia-reservas-production-4959da7e.up.railway.app/health

La API corre en el plan gratis de Railway y se duerme cuando nadie la usa: la primera carga puede tardar unos segundos.

Los correos salen por Resend sin dominio propio, así que solo llegan al correo de la cuenta de Resend. Si reservas con otro correo, la cita se crea igual, pero el correo no llega.

| Usuario                 | Contraseña       | Qué ve                               |
| ----------------------- | ---------------- | ------------------------------------ |
| `admin@barberiafilo.pe` | `filo-demo-2026` | Administración: todo el panel        |
| `diego@barberiafilo.pe` | `filo-demo-2026` | Barbero: su agenda y sus días libres |

Los datos vuelven a los de ejemplo cada madrugada (4:00, hora de Lima), así que puedes reservar, mover y cancelar sin miedo.

## Video

[![Video de la demo: una reserva desde el celular en 12 segundos](docs/video/portada.jpg)](docs/video/barberia-filo-demo.mp4)

50 segundos, grabado en la demo publicada: una reserva desde el celular, el correo de confirmación, dos personas confirmando el mismo horario a la vez y el panel del negocio. Haz clic en la imagen para verlo.

## Capturas

![Portada en escritorio](docs/capturas/escritorio-portada.jpg)

| Reserva en el celular                                                                                   | Agenda del panel                                                          |
| ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| <img src="docs/capturas/celular-reserva.png" alt="Paso de elegir día y hora en el celular" width="300"> | ![Agenda del día con todo el equipo](docs/capturas/escritorio-agenda.png) |

## Qué hace

**Para el cliente**, sin cuenta:

- Elige servicio (con precio y duración), barbero o «cualquiera disponible», y ve solo los horarios libres de los próximos 14 días.
- Deja nombre, celular y correo; recibe la confirmación con un enlace para cancelar y un botón para agregarla a su calendario.

**Para el negocio**, en `/panel`:

- Agenda del día (todo el equipo) y de la semana, con horario de atención, días libres y la hora actual.
- Crear citas por teléfono, moverlas, cancelarlas y marcarlas como atendidas o «no vino». El cliente recibe un correo en cada cambio.
- Servicios, perfiles del equipo, horario semanal por tramos y días libres (avisa si chocan con citas).
- Resumen: citas de hoy, ingreso estimado de la semana, servicio más pedido e inasistencias.
- Roles: administración ve todo; cada barbero, solo lo suyo.

**Reglas que cuida el backend:**

- La disponibilidad sale del horario, los días libres, las citas y la duración del servicio, en bloques de 15 minutos, en hora de Lima.
- Dos reservas no pueden chocar: se validan en una transacción y, además, PostgreSQL lo impide con una restricción de exclusión sobre el rango de tiempo de cada profesional. Ver [Probar los choques](#probar-los-choques).
- Límite de peticiones por persona: 5 intentos de inicio de sesión y 10 reservas por minuto.

## Tecnologías

| Parte   | Qué se usa                                                                                         |
| ------- | -------------------------------------------------------------------------------------------------- |
| Web     | Next.js 16 (App Router, Cache Components), React 19, TypeScript, Tailwind CSS 4, shadcn/ui, lucide |
| Forms   | react-hook-form + zod                                                                              |
| API     | NestJS 12, Prisma 7, PostgreSQL, JWT con roles, @nestjs/throttler y @nestjs/schedule               |
| Correo  | Resend o SMTP (Nodemailer)                                                                         |
| Pruebas | Vitest: unitarias de disponibilidad y hora de Lima, e2e contra la base real                        |
| Hosting | Web en Vercel; API (Docker) y PostgreSQL en Railway                                                |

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

## Publicación

**API y base de datos (Railway).** Un proyecto con PostgreSQL y un servicio desde este repositorio, con la variable `RAILWAY_DOCKERFILE_PATH=apps/api/Dockerfile`. La imagen compila la API y, al arrancar, aplica las migraciones pendientes. Variables del servicio:

| Variable                                  | Valor                                                                                                              |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `DATABASE_URL`                            | La de PostgreSQL en Railway (`${{Postgres.DATABASE_URL}}`)                                                         |
| `JWT_SECRET`                              | Una cadena larga y aleatoria (ver `.env.example`)                                                                  |
| `WEB_URL`                                 | La dirección de la web en Vercel                                                                                   |
| `DEMO_RESET`                              | `true`: carga los datos de ejemplo cada madrugada y al arrancar, si la base está vacía o los datos son de otro día |
| `MAIL_FROM` y `RESEND_API_KEY` o `SMTP_*` | El proveedor de correo                                                                                             |

**Web (Vercel).** Importa el repositorio con `apps/web` como carpeta raíz y define `NEXT_PUBLIC_API_URL` (la API) y `NEXT_PUBLIC_SITE_URL` (la dirección pública de la web, para los enlaces y Open Graph).

### Probar los choques

Los tests e2e usan la base local, que atiende una conexión a la vez. Contra la API publicada (PostgreSQL real, varias conexiones) este script manda 8 reservas al mismo tiempo para el mismo horario, revisa que entre una sola y la cancela:

```bash
npm run probar:choques -w api -- https://tu-api.up.railway.app
```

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

En Railway, SMTP solo funciona desde el plan Pro; en los demás planes, usa Resend (va por HTTPS). Resend necesita un dominio verificado para escribirle a cualquier correo; sin dominio, solo le llega al dueño de la cuenta.

## Usuarios de prueba del panel

Los crea el seed, con la contraseña de `SEED_PASSWORD` (por defecto `filo-demo-2026`):

| Correo                  | Rol                                  |
| ----------------------- | ------------------------------------ |
| `admin@barberiafilo.pe` | Administración: todo el panel        |
| `diego@barberiafilo.pe` | Barbero: su agenda y sus días libres |

Las citas del seed se calculan desde el día en que se corre, así que la agenda siempre muestra la semana actual.
