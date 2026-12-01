# Sesión 32 · Defensa técnica de CourseHub

**Duración sugerida: 7 minutos.** Antes de compartir pantalla, abre el proyecto en VS Code, una terminal en su raíz y Swagger en http://127.0.0.1:3031/docs. La demostración usa Docker Desktop, Node y una base de práctica. Los tokens y contraseñas solo se usan internamente.

| Tiempo | Qué decir | Qué mostrar |
|---|---|---|
| 0:00–0:40 | CourseHub gestiona cursos y matrículas. El estudiante consulta, el docente crea y edita sus cursos y el administrador puede gestionar cursos ajenos. Hoy seguiremos una edición de principio a fin. | Desplegar PATCH /v1/courses/{id} en Swagger. |
| 0:40–1:40 | El controlador recibe el ID, el DTO y la identidad. UpdateCourseUseCase comprueba la propiedad y guarda a través de CourseRepository. TypeOrmCourseRepository lleva esa operación a PostgreSQL. | Abrir src/courses/courses.controller.ts, src/courses/use-cases/update-course.use-case.ts y src/courses/adapters/typeorm-course.repository.ts. |
| 1:40–3:15 | Voy a editar el mismo curso como anónimo, como estudiante y como docente propietario. Antes de mirar el resultado: esperamos 401, 403 y 200 respectivamente. Un nivel inválido debe producir 400. | Ejecutar `node scripts/defensa-local.mjs`. Mostrar el título leído tras los rechazos y el título leído después de la edición autorizada. |
| 3:15–4:25 | La unitaria comprueba que un docente ajeno recibe rechazo y que el repositorio nunca guarda. La e2e envía HTTP, vuelve a leer PostgreSQL y detecta una escritura indebida aun si el estado HTTP parece correcto. | En src/courses/use-cases/update-course.use-case.spec.ts buscar “rejects an update from a different teacher”. En test/app.e2e-spec.ts buscar “persists only authorized changes”. Mostrar .github/workflows/quality.yml: en push y pull request configura PostgreSQL, instala con lockfile, ejecuta lint, unitarias, e2e y build. |
| 4:25–5:40 | Swagger describe el DTO y Bearer en la ruta versionada. La aplicación y las pruebas comparten configureHttp. Docker compila en una etapa y arranca como node con dependencias de producción en otra. | Mostrar el DTO y los códigos en Swagger, las dos etapas del Dockerfile y los nombres de variables en .env.example. |
| 5:40–7:00 | La única extensión es la ficha GraphQL de un curso. Puedo pedir title y level con JWT y recibir los mismos valores que devolvió REST. Para desplegar en una base vacía, el siguiente paso es una migración de esquema. | Mostrar las últimas tres líneas de la ejecución y src/course-graphql/course-graphql.controller.ts. |

## Preparación local

Si la instancia de la sesión 31 responde en el puerto 3031 y su base corre en coursehub-s31-e2e, basta con ejecutar desde la raíz:

```powershell
node scripts/defensa-local.mjs
```

Cada ensayo crea dos cuentas nuevas y un curso. El registro público crea estudiantes. El guion asigna el rol docente a su cuenta nueva mediante acceso de operador a la base **coursehub_revision** y después inicia sesión. El ID del curso proviene de la respuesta de creación. Espera un minuto entre ensayos si alcanzas el límite de login.

**Para preparar otra PC antes de la defensa**, clona la versión que contiene este guion, instala Node y Docker Desktop y construye o descarga las imágenes mientras tengas conexión. En una instalación nueva con estos nombres de contenedores disponibles:

```powershell
docker build -t coursehub-api:sesion31 .
docker pull postgres:16
docker network create coursehub-defensa
$env:POSTGRES_PASSWORD = [guid]::NewGuid().ToString('N')
$env:DATABASE_PASSWORD = $env:POSTGRES_PASSWORD
$env:JWT_SECRET = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
docker run -d --name coursehub-s31-e2e --network coursehub-defensa -e POSTGRES_DB=coursehub_revision -e POSTGRES_PASSWORD postgres:16
docker run -d --name coursehub-s31-http --network coursehub-defensa -p 127.0.0.1:3031:3000 -e NODE_ENV=development -e PORT=3000 -e DATABASE_HOST=coursehub-s31-e2e -e DATABASE_PORT=5432 -e DATABASE_NAME=coursehub_revision -e DATABASE_USER=postgres -e DATABASE_PASSWORD -e JWT_SECRET coursehub-api:sesion31
```

Aquí se usa desarrollo para crear el esquema de práctica y habilitar Swagger. Obtén HTTP 200 en `curl.exe -i http://127.0.0.1:3031/` antes del ensayo. Una vez preparadas las imágenes y arrancados los contenedores, el guion se comunica con servicios locales. Para producción, sigue la sección Docker del README y provisiona el esquema por separado.

## Respuestas para la defensa

1. **¿Por qué un caso de uso?** La decisión de quién puede editar debe ser la misma para cualquier consumidor. Un contrato de repositorio permite probar la decisión y verificar que nadie llamó a guardar. El aislamiento actual es parcial: el caso de uso aún lanza excepciones de Nest y el contrato usa la entidad del proyecto.
2. **¿Qué diferencia hay entre 401 y 403?** En esta edición, 401 indica que falta una identidad válida. Con 403 ya identificamos al estudiante, pero carece de permiso sobre el curso. La lectura posterior confirma que el título permanece intacto.
3. **¿Qué prueba detecta una regresión importante?** Si se pierde la regla de propiedad, fallan la unitaria del docente ajeno y la e2e de PATCH. Si se pierde el prefijo v1 o la validación del DTO, la e2e también falla aunque el caso de uso siga funcionando.
4. **¿Cómo inicia otra persona la API?** Construye desde Dockerfile y el lockfile, crea una base propia e inyecta sus variables. Para el ensayo se generan credenciales nuevas en la terminal. La entrega de producción requiere tablas provisionadas y un JWT_SECRET de al menos 32 caracteres.
5. **¿Qué mejorarías después?** Hoy la imagen de producción desactiva la sincronización de TypeORM. Prepararía una migración inicial y probaría en CI el recorrido base vacía → migración → creación y lectura de un curso.

## Respaldo del ensayo

Salida observada en la instancia local con el curso 1. Usar este registro solo si falla la demostración en vivo e identificarlo como un ensayo previo. En otra ejecución cambiará el ID.

```text
GET /docs-json → 200
Contrato PATCH: #/components/schemas/UpdateCourseDto
POST /auth/register → 201
POST /auth/login → 200
Cuenta de práctica autenticada: student
POST /auth/register → 201
POST /auth/login → 200
Cuenta de práctica autenticada: teacher
GET /auth/me → 200
POST /v1/courses → 201
PATCH /v1/courses/1 → 401
PATCH /v1/courses/1 → 403
PATCH /v1/courses/1 → 400
GET /v1/courses/1 → 200
Título tras los tres rechazos: Curso de defensa
PATCH /v1/courses/1 → 200
GET /v1/courses/1 → 200
Título persistido tras editar como propietario: Curso revisado
POST /graphql → 401
POST /graphql → 200
Ficha GraphQL: {"title":"Curso revisado","level":"beginner"}
```

En la revisión de la sesión 31 pasaron 102 unitarias y 4 e2e. Esa cifra corresponde a la ejecución local registrada entonces; el flujo de GitHub Actions se puede inspeccionar sin conexión en .github/workflows/quality.yml.
