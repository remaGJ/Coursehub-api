import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';

// Instancia de prácticas de la defensa. El docente se provisiona en su base aislada.
const base = 'http://127.0.0.1:3031';
const run = randomUUID();

async function request(method, path, expected, body, token) {
  const headers = {};
  if (body) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = 'Bearer ' + token;
  const response = await fetch(base + path, {
    method, headers, body: body && JSON.stringify(body),
    redirect: 'error', signal: AbortSignal.timeout(5000),
  });
  assert.equal(response.status, expected, method + ' ' + path + ' (HTTP inesperado)');
  console.log(method, path, '→', response.status);
  return response.json();
}

async function login(role) {
  const account = { email: role + '-' + run + '@example.org', password: randomUUID() };
  await request('POST', '/auth/register', 201, account);
  if (role === 'teacher') {
    // Solo el operador de la base de práctica asigna este rol a la cuenta recién creada.
    const sql = "UPDATE users SET role='teacher' WHERE email='" + account.email +
      "' AND role='student' RETURNING id";
    const changed = execFileSync('docker', ['exec', 'coursehub-s31-e2e', 'psql',
      '-XAtq', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres', '-d', 'coursehub_revision',
      '-c', sql], { encoding: 'utf8' }).trim();
    assert.match(changed, /^\d+$/, 'La base de práctica debe contener el docente registrado');
  }
  const session = await request('POST', '/auth/login', 200, account);
  assert.equal(session.user.role, role);
  console.log('Cuenta de práctica autenticada:', role);
  return session.accessToken;
}

const spec = await request('GET', '/docs-json', 200);
const patch = spec.paths['/v1/courses/{id}'].patch;
assert.ok(patch.security.some(scheme => Object.hasOwn(scheme, 'bearer')));
for (const status of [200, 400, 401, 403]) assert.ok(patch.responses[status]);
console.log('Contrato PATCH:', patch.requestBody.content['application/json'].schema.$ref);
const student = await login('student');
const teacher = await login('teacher');
const me = await request('GET', '/auth/me', 200, undefined, student);
assert.equal(me.role, 'student');
const course = await request('POST', '/v1/courses', 201,
  { title: 'Curso de defensa', level: 'beginner' }, teacher);
const path = '/v1/courses/' + course.id;
const change = { title: 'Curso revisado' };
await request('PATCH', path, 401, change);
await request('PATCH', path, 403, change, student);
await request('PATCH', path, 400, { level: 'experto' }, teacher);
const intact = await request('GET', path, 200);
assert.equal(intact.title, course.title);
console.log('Título tras los tres rechazos:', intact.title);
await request('PATCH', path, 200, change, teacher);
const saved = await request('GET', path, 200);
assert.equal(saved.title, change.title);
console.log('Título persistido tras editar como propietario:', saved.title);
const query = { query: 'query Ficha($id: Int!) { course(id: $id) { title level } }',
  variables: { id: course.id } };
await request('POST', '/graphql', 401, query);
const result = await request('POST', '/graphql', 200, query, student);
assert.deepEqual(result, { data: { course: { title: saved.title, level: saved.level } } });
console.log('Ficha GraphQL:', JSON.stringify(result.data.course));
