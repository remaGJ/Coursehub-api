import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

const port = Number(process.argv[2] ?? 3030);
const id = Number(process.argv[3] ?? 1);
assert.ok(Number.isInteger(port) && port > 0 && port <= 65535, 'Puerto inválido');
assert.ok(Number.isSafeInteger(id) && id > 0, 'ID inválido');
const base = `http://127.0.0.1:${port}`;

async function post(path, body, token) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = 'Bearer ' + token;
  return fetch(base + path, {
    method: 'POST', headers, body: JSON.stringify(body),
    redirect: 'error', signal: AbortSignal.timeout(5000),
  });
}

const query = 'query Ficha($id: Int!) { course(id: $id) { title level } }';
const body = { query, variables: { id } };
const detail = await fetch(base + '/v1/courses/' + id, { redirect: 'error' });
assert.equal(detail.status, 200, 'Selecciona el ID de un curso existente');
const { title, level } = await detail.json();
assert.equal((await post('/graphql', body)).status, 401);
console.log('Sin JWT: 401');

const account = { email: randomUUID() + '@example.org', password: randomUUID() };
assert.equal((await post('/auth/register', account)).status, 201);
const login = await post('/auth/login', account);
assert.equal(login.status, 200);
const { accessToken } = await login.json();
const res = await post('/graphql', body, accessToken);
assert.equal(res.status, 200);
const result = await res.json();
assert.deepEqual(result, { data: { course: { title, level } } });
console.log('Con JWT: 200', JSON.stringify(result));

const missing = await post('/graphql', { query, variables: { id: -1 } }, accessToken);
assert.equal(missing.status, 200);
assert.deepEqual(await missing.json(), { data: { course: null } });
console.log('Curso ausente: data.course = null');
for (const invalid of ['{ course(id: 1) { password } }', 'mutation { remove(id: 1) }']) {
  assert.equal((await post('/graphql', { query: invalid }, accessToken)).status, 400);
}
console.log('Campo ajeno al esquema y mutación: 400');
