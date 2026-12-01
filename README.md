# CourseHub API

API REST hecha con NestJS para gestionar **estudiantes**, **cursos** y **matrículas**.
Los datos se guardan en memoria (se reinician al apagar el servidor).

## Instalación y ejecución

```bash
npm install
npm run start:dev   # http://localhost:3000
npm test            # pruebas unitarias
```

## Pruebas automatizadas (Testing)

El proyecto utiliza **Vitest** como ejecutor de pruebas rápido e integrado con TypeScript y ESM.

### Verificación local completa

El repositorio usa `pnpm-lock.yaml`; instala dependencias y verifica el proyecto
con los siguientes comandos:

```bash
pnpm install --frozen-lockfile
pnpm run lint
pnpm run test
pnpm run test:e2e
pnpm run build
```

Las pruebas e2e requieren PostgreSQL local y una base **exclusiva** llamada
`coursehub_e2e`. Créala con un usuario que pueda conectarse:

```sql
CREATE DATABASE coursehub_e2e;
```

En PowerShell, define la contraseña de ese usuario antes de ejecutar el e2e:

```powershell
$env:E2E_DATABASE_PASSWORD = "tu-contraseña-local"
pnpm run test:e2e
```

Opcionalmente, define `E2E_DATABASE_HOST`, `E2E_DATABASE_PORT` y
`E2E_DATABASE_USER` si PostgreSQL no usa `127.0.0.1:5432` y el usuario
`postgres`. El conjunto selecciona únicamente `coursehub_e2e`, sincroniza allí
el esquema y elimina el usuario de prueba antes y después de cada ejecución.
No apunta a la base de desarrollo indicada por `.env`.

El workflow de GitHub Actions instala con el lockfile, ejecuta lint, pruebas
unitarias, e2e contra un servicio PostgreSQL temporal y construye el proyecto.

### Comandos de ejecución

```bash
# Ejecutar todo el conjunto de pruebas unitarias
npm test

# Ejecutar únicamente las pruebas del caso de uso de cursos
npm test -- update-course

# Ejecutar pruebas en modo interactivo/observador (watch)
npm run test:watch

# Generar reporte de cobertura de código
npm run test:cov
```

### Estructura de pruebas unitarias (Patrón Arrange - Act - Assert)

Las pruebas unitarias de casos de uso (como `UpdateCourseUseCase`) desacoplan la regla de negocio de la infraestructura mediante repositorios simulados (*mock repository*) inyectados con `COURSE_REPOSITORY`. Esto permite verificar reglas sin necesidad de una base de datos real ni peticiones HTTP:

1. **Arrange (Preparar):** Se configura el estado previo, datos de entrada y respuestas de los mocks (`findById`, `save`).
2. **Act (Ejecutar):** Se invoca el método `execute` del caso de uso.
3. **Assert (Verificar):** Se comprueba el resultado retornado, la excepción esperada (`NotFoundException`, `ForbiddenException`) y que las interacciones con el repositorio (`save`) solo ocurran cuando la regla lo autoriza.

#### Escenarios protegidos en `UpdateCourseUseCase`:
- **Caso exitoso:** Un docente dueño del curso (`createdByUserId === actor.id`) puede modificarlo y los cambios se guardan.
- **Recurso inexistente (404):** Si el curso no existe, lanza `NotFoundException` y no llama a `save`.
- **Rechazo por regla (403):** Si otro docente intenta modificar un curso ajeno, lanza `ForbiddenException` y se garantiza que el repositorio no persiste ningún cambio.
- **Administrador:** Un usuario con rol `ADMIN` puede modificar cualquier curso independientemente del creador.

### Pruebas de controladores con casos de uso simulados

En las pruebas de controladores (por ejemplo, `CoursesController`), no se revalida la lógica de negocio interna, sino la correcta **delegación** de los parámetros HTTP hacia el caso de uso y la **propagación de excepciones**:

- **Delegación precisa:** Se comprueba que el controlador preserve el `id`, el DTO de entrada y entregue la identidad del usuario autenticado (`req.user`) sin mutar datos.
- **Propagación de errores:** Si el caso de uso lanza un error (como `ForbiddenException`), el controlador debe dejarlo propagar para que los filtros de excepción globales lo capturen; no debe atraparlo ni transformarlo en un falso `200 OK`.
- **Cobertura de ramas:** El análisis con `npm run test:cov` permite identificar métodos o bifurcaciones opcionales (como `req?.user` no definido) para asegurar que todas las ramas críticas cuenten con aserciones significativas.

## Configuración del entorno

`ConfigModule` valida las variables antes de inicializar la conexión a PostgreSQL.
Consulta `.env.example` para los nombres y valores de ejemplo:

- `DATABASE_HOST`, `DATABASE_NAME`, `DATABASE_USER` y `DATABASE_PASSWORD` son
  obligatorias.
- `DATABASE_PORT` usa `5432` por defecto y `PORT` usa `3000`.
- `NODE_ENV` acepta `development`, `test` o `production` y usa `development`
  por defecto. Solo en `development` se permite que `DATABASE_PASSWORD` esté
  vacío; en los demás entornos debe contener al menos un carácter.

## Estructura de módulos

```
src/
├── students/      # StudentsModule  (CRUD de estudiantes, ParseStudentIdPipe)
├── courses/       # CoursesModule   (CRUD de cursos)
└── enrollments/   # EnrollmentsModule (matrículas; usa StudentsService y CoursesService)
```

`EnrollmentsModule` importa `StudentsModule` y `CoursesModule`, que exportan sus services.

## Datos iniciales

| Recurso | Datos |
|---|---|
| Estudiantes | `1` Carlos (activo), `2` José (**inactivo**), `3` Lucrecia (activa) |
| Cursos | `1` NestJS Fundamentals, `2` REST APIs with NestJS, `3` NestJS Architecture |

## Endpoints de matrículas

| Método | Ruta | Descripción | Respuestas |
|---|---|---|---|
| POST | `/enrollments` | Registra una matrícula | 201, 400, 404, 409, 422 |
| GET | `/enrollments` | Lista matrículas. Filtros opcionales combinables: `?studentId=&courseId=` | 200, 400 |
| GET | `/students/:studentId/enrollments` | Matrículas de un estudiante | 200, 400, 404 |
| GET | `/courses/:courseId/enrollments` | Matrículas de un curso | 200, 400, 404 |
| DELETE | `/enrollments/:id` | Cancela una matrícula | 204, 400, 404 |

### Reglas y errores

| Situación | Código |
|---|---|
| Body inválido, campo no permitido o id/filtro no numérico | 400 Bad Request |
| Estudiante, curso o matrícula inexistente | 404 Not Found |
| Matrícula duplicada (mismo `studentId` + `courseId`) | 409 Conflict |
| Estudiante inactivo | 422 Unprocessable Entity |

La validación es global (`ValidationPipe` con `whitelist` y `forbidNonWhitelisted`).
Los identificadores de ruta se validan con `ParseStudentIdPipe` y `ParseIntPipe`.

## Ejemplos de request y response

### Registrar matrícula válida

```http
POST /enrollments
Content-Type: application/json

{ "studentId": 1, "courseId": 1 }
```
```json
// 201 Created
{ "id": 1, "studentId": 1, "courseId": 1 }
```

### Matrícula duplicada

```http
POST /enrollments
{ "studentId": 1, "courseId": 1 }
```
```json
// 409 Conflict
{
  "message": "El estudiante ya está matriculado en este curso",
  "error": "Conflict",
  "statusCode": 409
}
```

### Estudiante inactivo

```http
POST /enrollments
{ "studentId": 2, "courseId": 1 }
```
```json
// 422 Unprocessable Entity
{
  "message": "El estudiante 2 está inactivo",
  "error": "Unprocessable Entity",
  "statusCode": 422
}
```

### Estudiante o curso inexistente

```http
POST /enrollments
{ "studentId": 99, "courseId": 1 }
```
```json
// 404 Not Found
{ "message": "Estudiante no encontrado", "error": "Not Found", "statusCode": 404 }
```

```http
POST /enrollments
{ "studentId": 1, "courseId": 99 }
```
```json
// 404 Not Found
{ "message": "Curso 99 no encontrado", "error": "Not Found", "statusCode": 404 }
```

### Datos inválidos

```http
POST /enrollments
{ "studentId": "a", "courseId": 1, "foo": "x" }
```
```json
// 400 Bad Request
{
  "message": [
    "property foo should not exist",
    "studentId must be a positive number",
    "studentId must be an integer number"
  ],
  "error": "Bad Request",
  "statusCode": 400
}
```

### Listar con filtros

`GET /enrollments` acepta los filtros opcionales `search` (coincidencia parcial
sin distinguir mayúsculas en el nombre del estudiante o título del curso),
`studentId`, `courseId` y `activeOnly=true`, además de `page` (por defecto `1`)
y `limit` (por defecto `10`, máximo `50`). La respuesta incluye las entidades
relacionadas `student` y `course`, y metadatos de paginación.

```http
GET /enrollments
```
```json
{
  "items": [
    {
      "id": 1,
      "student": { "id": 1, "name": "Carlos" },
      "course": { "id": 1, "title": "NestJS Fundamentals" }
    }
  ],
  "meta": { "total": 1, "page": 1, "limit": 10 }
}
```

```http
GET /enrollments?search=nest&activeOnly=true&page=1&limit=5
```

### Matrículas por estudiante y por curso

```http
GET /students/1/enrollments
```
```json
// 200 OK
[ { "id": 1, "studentId": 1, "courseId": 1 } ]
```

```http
GET /courses/1/enrollments
```
```json
// 200 OK
[ { "id": 1, "studentId": 1, "courseId": 1 } ]
```

```http
GET /students/abc/enrollments
```
```json
// 400 Bad Request
{
  "message": "El identificador del estudiante debe ser un número entero positivo",
  "error": "Bad Request",
  "statusCode": 400
}
```

### Cancelar una matrícula

```http
DELETE /enrollments/1
```
```
204 No Content
```

Si se repite:
```json
// 404 Not Found
{ "message": "Matrícula 1 no encontrada", "error": "Not Found", "statusCode": 404 }
```

## Otros endpoints

| Método | Ruta | Descripción |
|---|---|---|
| GET / POST | `/students` | Listar (filtros `career`, `semester`, `isActive`) / crear |
| GET / PATCH / DELETE | `/students/:id` | Consultar / actualizar / eliminar |
| PATCH | `/students/:id/status` | Alternar activo/inactivo |
| GET / POST | `/v1/courses` | Listar cursos paginados (filtros `level`, `page`, `limit`, `sortBy`, `order`) / crear |
| GET / PATCH / DELETE | `/v1/courses/:id` | Consultar / actualizar / eliminar |

### Listar cursos

`GET /v1/courses` acepta `level` como filtro exacto, `page` (por defecto `1`),
`limit` (por defecto `10`, máximo `50`), `sortBy` (`id`, `title` o `level`;
por defecto `id`) y `order` (`ASC` o `DESC`; por defecto `ASC`).
Los valores inválidos, incluidos `page=0`, `limit=200`, `sortBy=createdAt`
y `order=sideways`, responden `400 Bad Request`.

```http
GET /v1/courses?level=beginner&page=2&limit=5&sortBy=title&order=ASC
```

```json
{
  "items": [],
  "meta": {
    "total": 0,
    "page": 2,
    "limit": 5,
    "totalPages": 0
  }
}
```

## Autenticación y control de acceso (RBAC y Propiedad)

El sistema utiliza autenticación basada en JSON Web Tokens (JWT) mediante Passport (`passport-jwt`) junto con control de acceso basado en roles (`RolesGuard`) y verificación de propiedad en la capa de servicios.

### Roles de usuario (`UserRole`)

Los usuarios cuentan con un rol cerrado modelado mediante la enumeración:
* `admin`: Acceso completo de gestión.
* `teacher`: Puede crear cursos y modificar los cursos de su autoría.
* `student`: Rol por defecto de menor privilegio asignado al registrarse.

### Clasificación de rutas y políticas de autorización

| Método | Ruta | Acceso | Políticas aplicadas |
|---|---|---|---|
| POST | `/auth/register` | **Pública** | Registro con rol por defecto `student` |
| POST | `/auth/login` | **Pública** | Retorna `accessToken` firmado con `sub`, `email` y `role` |
| GET | `/auth/me` | **Protegida** | `JwtAuthGuard` (retorna `req.user`) |
| POST | `/v1/courses` | **Protegida** | `JwtAuthGuard`, `RolesGuard` (`@Roles('teacher', 'admin')`). Asigna `createdByUserId` |
| GET | `/v1/courses` | **Pública** | Listar cursos paginados con filtros |
| GET | `/v1/courses/:id` | **Pública** | Consultar detalle de curso |
| PATCH | `/v1/courses/:id` | **Protegida** | `JwtAuthGuard` + Regla de propiedad en servicio (Admin o docente propietario) |
| DELETE | `/v1/courses/:id` | **Protegida** | `JwtAuthGuard`, `RolesGuard` (`@Roles('admin')`) |
| CRUD | `/students` | **Pública** | Gestión de estudiantes |
| CRUD | `/enrollments` | **Pública** | Gestión de matrículas |

### Matriz de evaluación para `PATCH /v1/courses/:id`

| Caso de prueba | Token enviado | Rol del usuario | ¿Es propietario? | Respuesta | Motivo |
|---|---|---|---|---|---|
| Sin token | Ninguno | N/A | N/A | **`401 Unauthorized`** | `JwtAuthGuard` rechaza la solicitud |
| Estudiante | Token válido | `student` | No | **`403 Forbidden`** | El servicio comprueba que no es admin ni propietario |
| Docente ajeno | Token válido | `teacher` | No (`createdByUserId !== actor.id`) | **`403 Forbidden`** | Solo el docente autor o un admin puede editar |
| Docente propietario | Token válido | `teacher` | Sí (`createdByUserId === actor.id`) | **`200 OK`** | Coincide la propiedad del recurso |
| Administrador | Token válido | `admin` | No relevante (`canManageAny = true`) | **`200 OK`** | El admin tiene privilegios globales de modificación |

### Información mínima requerida en la identidad autenticada

Para evaluar tanto el control de acceso por roles como la regla de propiedad de recursos, la identidad autenticada (`AuthenticatedUser` / `req.user`) debe incorporar como mínimo:

1. **`id` (`number`):** Necesario para comprobar la propiedad del recurso frente a `course.createdByUserId === actor.id`.
2. **`role` (`UserRole`):** Necesario para que `RolesGuard` y la regla de negocio verifiquen si el usuario es `admin`, `teacher` o `student`.
3. **`email` (`string`):** Para identificación y auditoría del usuario en el sistema.

## Seguridad por capas (CORS, Rate Limiting y HTTPS)

### Matriz de capas de seguridad

| Riesgo | Control principal | Control complementario |
|---|---|---|
| Cuerpo malformado | DTO y `ValidationPipe` | Límite de tamaño de petición |
| Token robado en tránsito | HTTPS / TLS | Vencimiento corto de JWT (`15m`) |
| Fuerza bruta de login | Limitación de tasa (`ThrottlerModule` / 5 intentos por min) | Mensaje genérico y hash bcrypt (cost factor 12) |
| Acción sin permiso | Roles (`RolesGuard`) y propiedad en servicio | Registro de auditoría |
| Sitio web no autorizado | CORS | JWT y autorización en el servidor |

### CORS (Cross-Origin Resource Sharing)
CORS restringe qué orígenes web en un navegador pueden leer las respuestas de la API (`app.enableCors(...)`).
* **CORS no es autorización:** No previene que clientes fuera del navegador (como Postman, scripts o curl) envíen peticiones. Las rutas protegidas siempre exigen validación de JWT y roles.
* Orígenes configurados en desarrollo: `http://localhost:5173` y `https://coursehub.example.edu`.

### Limitación de tasa (Rate Limiting)
Implementado con `@nestjs/throttler`:
* **Límite global:** 20 solicitudes por minuto (`ttl: 60_000`, `limit: 20`).
* **Límite estricto en login (`POST /auth/login`):** Máximo 5 intentos por minuto (`@Throttle({ default: { limit: 5, ttl: 60_000 } })`). Al 6.º intento consecutivo en la misma ventana, responde **`429 Too Many Requests`**.

### Reglas de seguridad para producción
1. **Producción requiere HTTPS/TLS:** El tráfico en tránsito debe estar cifrado para evitar la interceptación de tokens Bearer. La terminación TLS debe estar garantizada por el proxy inverso, balanceador o plataforma de despliegue.
2. **Secretos exclusivos en el entorno:** Variables sensibles como `JWT_SECRET` y credenciales de base de datos viven **únicamente** en variables de entorno del servidor de producción, nunca hardcodeadas ni versionadas en el repositorio.



## Sesión 28 · Cliente de cursos v1

El CRUD de cursos se trasladó de `/courses` a `/v1/courses`. Actualiza la URL de los consumidores. Autenticación continúa en `/auth` y la consulta de matrículas continúa en `/courses/:courseId/enrollments`. En desarrollo, `/docs` y `/docs-json` muestran las operaciones de autenticación y cursos.

1. Inicia la API con PostgreSQL de desarrollo y `pnpm start:dev`.
2. Importa `CourseHub_v1.postman_collection.json` en Postman. En un entorno local configura `baseUrl` (por defecto `http://localhost:3000`), `teacherEmail` y `teacherPassword` de una cuenta de prueba con rol docente. Guarda la contraseña solo como valor local y evita exportarla.
3. Ejecuta la colección completa en orden con Collection Runner. Cada ejecución registra un estudiante con credenciales temporales, prueba paginación y comprueba los errores 401 y 403. Después inicia sesión como docente, crea un curso y lee el registro creado. Los tokens solo viven durante la ejecución.
4. Usa una base de prácticas: cada ejecución correcta añade una cuenta y un curso. El límite de login es de cinco solicitudes por minuto.

## Sesión 29 · Ejecutar CourseHub con Docker

Desde la raíz del repositorio, con Docker Desktop en modo de contenedores Linux:

```powershell
docker build -t coursehub-api:sesion29 .
```

La compilación usa Node 24 fijado por digest y las versiones de npm registradas en `package-lock.json`. La imagen final instala las dependencias de producción y ejecuta `dist/main.js` como el usuario `node`.

### Arrancar con PostgreSQL en Docker Desktop

Este ejemplo usa el contenedor local `coursehub-postgres` con el puerto 5432 publicado y un archivo `.env` local con las credenciales de esa base. Para crear tu configuración, copia `.env.example` como `.env`, sustituye los valores de ejemplo y elige un secreto JWT aleatorio de al menos 32 caracteres. En PowerShell puedes generar uno con `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`.

```powershell
docker start coursehub-postgres
docker run -d --name coursehub-api-s29 --env-file .env -e NODE_ENV=production -e DATABASE_HOST=host.docker.internal -e PORT=3000 -p 127.0.0.1:3029:3000 coursehub-api:sesion29
curl.exe -i http://localhost:3029/
```

Espera a que la API se conecte a PostgreSQL. La ruta pública `GET /` devuelve HTTP 200. Para usar los recursos persistentes en producción, la base debe tener el esquema de CourseHub provisionado: TypeORM solo sincroniza las tablas en desarrollo y pruebas. Una base vacía permite verificar el arranque con `GET /`.

| Variable | Uso |
|---|---|
| `DATABASE_HOST` | Obligatoria. Dirección de PostgreSQL accesible desde el contenedor. En una red Docker compartida, usa el nombre del contenedor de la base. |
| `DATABASE_PORT` | Puerto de PostgreSQL. Por defecto, 5432. |
| `DATABASE_NAME`, `DATABASE_USER`, `DATABASE_PASSWORD` | Base, usuario y contraseña. Los tres son obligatorios en producción. |
| `JWT_SECRET` | Secreto de firma obligatorio, mínimo 32 caracteres. |
| `JWT_EXPIRES_IN` | Vigencia del token. Por defecto, 15m. |
| `NODE_ENV` | La imagen usa production. El comando lo establece explícitamente porque el archivo local puede indicar development. |
| `PORT` | Puerto HTTP interno. Por defecto, 3000. El ejemplo lo publica en el puerto local 3029. |

Para verificar el contenido y los montajes:

```powershell
docker inspect --format '{{json .Mounts}}' coursehub-api-s29
docker exec coursehub-api-s29 ls -a /app
docker exec coursehub-api-s29 id -un
```

El resultado esperado es una lista de montajes vacía, los archivos de npm junto con `dist` y `node_modules` en `/app`, y el usuario `node`. Docker inyecta el archivo de variables al crear el contenedor. Para detener o reanudar esta instancia usa `docker stop coursehub-api-s29` o `docker start coursehub-api-s29`.

## Sesión 30 · Carga local y consulta GraphQL

### Medición de lectura

Hipótesis: una instancia local con un curso de muestra puede completar 12 lecturas paginadas con dos solicitudes simultáneas, todas con HTTP 200 y el formato esperado. El cliente usa exclusivamente 127.0.0.1, no sigue redirecciones y aplica un tiempo máximo de tres segundos por solicitud. Ante un fallo deja de iniciar solicitudes y espera las que ya están en curso.

Desde la raíz, con la API en el puerto 3030, ejecuta:

```powershell
node scripts/carga-local.mjs 3030
```

Se midió `GET /v1/courses?page=1&limit=1` desde Windows con Node 24.15.0, sin calentamiento previo de esa ruta. La API corrió en Docker con Node 24.22.3, NODE_ENV=test y PostgreSQL 16.16 en otro contenedor. Hubo un curso y ningún otro cliente de prueba. La medición incluye recibir y validar el cuerpo JSON.

| Solicitudes | Concurrencia | HTTP 200 | Fallos | Duración total | Mediana | p95 | Máximo |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 12 | 2 | 12 | 0 | 157,1 ms | 8,3 ms | 115,1 ms | 115,1 ms |

La hipótesis se cumplió en esta ejecución. Con 12 datos y percentil por rango más cercano, el p95 coincide con el máximo. La muestra no permite estimar capacidad sostenida. El límite global es de 20 solicitudes por minuto: espera una ventana antes de repetir. Si aparece un 429, revisa el límite; para errores de conexión o de servidor, revisa los registros de la API y PostgreSQL antes de probar de nuevo.

### Extensión · Ficha de un curso

La misma aplicación sirve `POST /graphql`. Reutiliza el guard Bearer JWT, el límite global de solicitudes y `CoursesService.findOne`. Cualquier usuario autenticado puede leer una ficha. La consulta admite una operación, un curso por ID entero y los campos id, title y level. No ofrece mutaciones, fragmentos nombrados ni listas.

Para iniciar desde el código, instala las dependencias con `pnpm install --frozen-lockfile`, configura el archivo local de variables como en la sección anterior y ejecuta `pnpm start:dev`. Para Docker, construye desde el código actualizado con `docker build -t coursehub-api:sesion30 .` y usa las instrucciones de la sesión 29 con esa etiqueta, otro nombre de contenedor y el puerto publicado 3030. Las operaciones sobre cursos requieren el esquema provisionado.

En Postman, usa POST, un JWT obtenido mediante `POST /auth/login`, y este cuerpo JSON:

```json
{
  "query": "query Ficha($id: Int!) { course(id: $id) { title level } }",
  "variables": { "id": 1 }
}
```

Con un curso existente, la respuesta contiene `data.course` con los campos solicitados; un ID inexistente devuelve HTTP 200 y `data.course: null`. Sin JWT, la API devuelve 401. Una mutación o un campo fuera del esquema devuelve 400. Los errores de ejecución GraphQL pueden aparecer en `errors` dentro de una respuesta HTTP 200.

Para la comprobación automática usa una base de práctica. El script registra un estudiante por ejecución, inicia sesión y compara la ficha GraphQL con REST. Indica el puerto de tu API y el ID de un curso existente:

```powershell
node scripts/probar-graphql.mjs 3030 1
```

## Sesión 31 · Revisión integral y guion de defensa

### Evidencia revisada

| Área | Evidencia y alcance |
|---|---|
| Arquitectura | El controlador PATCH delega en UpdateCourseUseCase. El caso de uso inyecta COURSE_REPOSITORY; TypeOrmCourseRepository implementa la persistencia. El aislamiento es parcial: el contrato usa la clase Course decorada con TypeORM y el caso de uso lanza excepciones HTTP de Nest. |
| Seguridad | POST de cursos exige JWT y rol docente o administrador. PATCH exige JWT y evalúa propiedad o administración. La suite unitaria cubre propietario, administrador y docente ajeno; la nueva e2e comprueba las escrituras contra PostgreSQL. |
| Calidad | 102 pruebas unitarias y 4 e2e aprobadas. La e2e de PATCH usa el mismo versionado, ValidationPipe y filtro HTTP que el arranque normal. |
| Contrato | En la imagen de desarrollo, GET /docs-json anuncia PATCH /v1/courses/{id} con Bearer, UpdateCourseDto y respuestas 200, 400, 401, 403, 404, 429 y 500. Se observaron 200, 400, 401 y 403 en el flujo de edición. |
| Operación | La imagen coursehub-api:sesion31 se construyó desde el Dockerfile. El proceso corre como node; /app/.env está ausente. Git rastrea .env.example y excluye .env. Las credenciales de verificación se inyectaron al arrancar los contenedores. |

### Tres riesgos y decisión

| Riesgo | Impacto | Esfuerzo | Decisión |
|---|---|---|---|
| La suite e2e tenía un arranque HTTP distinto y podía pasar aunque fallaran la URL versionada, el DTO o el formato de error de la entrega. | Alto | Bajo | Corregido. El punto de entrada y la suite invocan configureHttp antes de escuchar o inicializar. |
| El actor de la edición es opcional en el caso de uso y la comprobación de propiedad aparece también en CoursesService.update. Una futura llamada interna puede omitir la identidad; la ruta actual tiene JwtAuthGuard. | Alto | Medio | Pendiente: unificar la regla y exigir identidad a los consumidores internos. |
| La imagen de producción necesita tablas provisionadas y el repositorio carece de migraciones ejecutables para inicializar una base nueva. | Alto en despliegue desde cero | Medio | Pendiente: preparar y ensayar migraciones antes del despliegue en una base vacía. |

Se eligió el primer riesgo porque puede resolverse y demostrarse en esta sesión preservando el contrato público. La nueva prueba registra e inicia sesión con una cuenta de la base e2e, verifica 401 sin JWT, 400 con nivel inválido y 403 para un usuario ajeno. Lee la fila tras los rechazos; después prepara un docente propietario, obtiene un nuevo JWT y confirma con una segunda lectura que el PATCH 200 sí persistió el título.

### Guion de demostración

1. Mostrar las llamadas a configureHttp en src/main.ts y test/app.e2e-spec.ts. Abrir src/configure-http.ts para localizar el versionado, el pipe y el filtro.
2. Ejecutar `pnpm test` y `pnpm run test:e2e`. La segunda orden requiere un PostgreSQL de pruebas con la base coursehub_e2e y E2E_DATABASE_PASSWORD configurada en la terminal. E2E_DATABASE_HOST, E2E_DATABASE_PORT y E2E_DATABASE_USER permiten seleccionar la instancia. Mostrar el resumen y la prueba «enforces the versioned course update contract and persists only authorized changes».
3. Abrir /docs en desarrollo y desplegar PATCH /v1/courses/{id}. Mostrar Bearer, el DTO y los errores. En la instancia de revisión local, ejecutar:

```powershell
curl.exe -s -o NUL -w "GET cursos -> %{http_code}\n" http://127.0.0.1:3031/v1/courses
curl.exe -s -o NUL -w "PATCH sin JWT -> %{http_code}\n" -X PATCH http://127.0.0.1:3031/v1/courses/1
```

4. Cerrar con el 200 y el 401 observados y la comprobación de persistencia de la e2e. La verificación del contrato se concentró en autenticación y cursos; la tabla de riesgos identifica el trabajo pendiente.

## Sesión 32 · Demostración y defensa técnica

[Guion de siete minutos, preparación, preguntas y respaldo del ensayo](docs/defensa-sesion-32.md). Con la instancia de práctica en el puerto 3031, ejecuta `node scripts/defensa-local.mjs` desde la raíz.
