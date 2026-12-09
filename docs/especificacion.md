# Especificación

Copia de la especificación original: reglas comunes a todos los proyectos y la sección de este.

## Reglas comunes

Todos los proyectos usan TypeScript, se publican funcionando y llevan un README que los venda. Estas reglas valen para los 5.

### Stack base

| Parte                     | Elección                                                      |
| ------------------------- | ------------------------------------------------------------- |
| Frontend                  | Next.js (App Router), TypeScript, Tailwind CSS                |
| Componentes               | shadcn/ui; íconos con lucide-react                            |
| Formularios               | react-hook-form + zod                                         |
| Backend (proyectos 3 y 4) | NestJS + PostgreSQL + Prisma                                  |
| Autenticación             | JWT con roles en NestJS                                       |
| Correo                    | Resend o Nodemailer (SMTP de prueba)                          |
| Despliegue                | Vercel (frontend); Railway o Render (backend y base de datos) |

### Calidad

- Diseño responsive, pensado primero para el celular.
- Textos e imágenes realistas en español; nada de "lorem ipsum". Fotos libres de Unsplash o Pexels.
- Negocios y marcas inventados, nunca nombres o logos de negocios reales.
- ESLint y Prettier configurados; sin errores en consola.
- SEO básico: título, descripción y Open Graph en cada página.
- Variables secretas en `.env`, con un `.env.example` en el repo.
- Datos de ejemplo con un script de seed para que la demo nunca esté vacía.
- Commits pequeños y con mensajes claros.

### README de cada repositorio

1. Nombre y una línea de qué problema resuelve
2. Enlace a la demo en vivo y, si hay panel, usuario y contraseña de prueba
3. 2–3 capturas (escritorio y celular)
4. Funcionalidades principales
5. Tecnologías usadas
6. Cómo correrlo en local

### Monorepo (proyectos con backend)

```text
proyecto/
  apps/
    web/   (Next.js)
    api/   (NestJS + Prisma)
  README.md
  .env.example
```

## Proyecto 3: sistema de reservas con panel admin

Un sistema de citas para una barbería inventada, "Barbería Filo", donde el cliente reserva en línea y el negocio gestiona todo desde un panel. Es el proyecto que demuestra que haces sistemas a medida. Tiempo estimado: 1–2 semanas. Monorepo Next.js + NestJS + PostgreSQL.

### Funcionalidades

**Cliente (público, sin cuenta):**

1. Elige servicio (corte, barba, corte + barba) con precio y duración
2. Elige profesional o "cualquiera"
3. Ve solo los horarios libres del día elegido
4. Deja nombre, teléfono y correo, y recibe confirmación por correo con enlace para cancelar

**Panel (admin y empleado):**

1. Agenda del día y de la semana por profesional
2. Crear, mover o cancelar citas; marcar como atendida o "no vino"
3. CRUD de servicios, profesionales y horarios de atención (incluye días libres)
4. Resumen: citas de hoy, ingresos estimados de la semana, servicio más pedido

### Modelo de datos

| Tabla        | Campos principales                                                                                                                            |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| User         | nombre, email, contraseña (hash), rol (ADMIN, STAFF)                                                                                          |
| Professional | nombre, foto, activo, userId opcional                                                                                                         |
| Service      | nombre, duración (min), precio, activo                                                                                                        |
| WorkingHours | professionalId, día de la semana, hora inicio, hora fin                                                                                       |
| TimeOff      | professionalId, fecha inicio, fecha fin, motivo                                                                                               |
| Booking      | serviceId, professionalId, cliente (nombre, teléfono, email), inicio, fin, estado (CONFIRMED, CANCELLED, DONE, NO_SHOW), token de cancelación |

### Endpoints

| Módulo        | Endpoints                                                                                                    |
| ------------- | ------------------------------------------------------------------------------------------------------------ |
| auth          | `POST /auth/login`, `GET /auth/me`                                                                           |
| services      | `GET /services` (público), `POST/PATCH/DELETE /services` (admin)                                             |
| professionals | `GET /professionals` (público), CRUD (admin)                                                                 |
| availability  | `GET /availability?serviceId=&professionalId=&date=` → horarios libres                                       |
| bookings      | `POST /bookings` (público), `GET /bookings?from=&to=`, `PATCH /bookings/:id`, `POST /bookings/cancel/:token` |
| dashboard     | `GET /dashboard/summary`                                                                                     |

### Reglas importantes

- La disponibilidad se calcula con horario de atención, días libres, citas existentes y duración del servicio, en bloques de 15 minutos.
- Dos reservas no pueden chocar: validar en el backend dentro de una transacción.
- Zona horaria America/Lima.
- Seed con 3 profesionales, 4 servicios y citas de la semana para que la demo luzca viva.

### Criterios de terminado

- [ ] Un cliente reserva desde el celular en menos de 1 minuto
- [ ] No se pueden crear dos citas en el mismo horario
- [ ] Llega el correo de confirmación con enlace para cancelar
- [ ] El panel muestra la agenda y el resumen con datos del seed
- [ ] Tests de la lógica de disponibilidad
- [ ] Publicado (web en Vercel, API y base de datos en Railway o Render) con usuario de prueba en el README
