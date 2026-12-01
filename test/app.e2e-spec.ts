import { configureHttp } from '../src/configure-http.js';
import { Course } from '../src/courses/entities/course.entity.js';
import { UserRole } from '../src/users/user-role.enum.js';
import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { User } from '../src/users/entities/user.entity.js';
import { AppModule } from '../src/app.module.js';

describe('AppController (e2e)', () => {
  let app: INestApplication;
  const email = 'e2e.student@coursehub.test';
  const password = 'E2eTestPassword123';

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureHttp(app);
    await app.init();
    await app.get(DataSource).getRepository(User).delete({ email });
  });

  it('serves the public root route', async () => {
    await request(app.getHttpServer())
      .get('/')
      .expect(200)
      .expect('Coursehub API esta en linea chavalon :D');
  });

  it('rejects access to the protected route without a token', async () => {
    await request(app.getHttpServer()).get('/auth/me').expect(401);
  });

  it('allows an authenticated user to access the protected route', async () => {
    const registration = await request(app.getHttpServer())
      .post('/auth/register')
      .send({ email, password })
      .expect(201);
    const login = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email, password })
      .expect(200);

    const profile = await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', `Bearer ${login.body.accessToken}`)
      .expect(200);

    expect(profile.body).toMatchObject({
      id: registration.body.id,
      email,
      role: 'student',
    });
  });

  it('enforces the versioned course update contract and persists only authorized changes', async () => {
    const http = request(app.getHttpServer());
    const db = app.get(DataSource);
    const users = db.getRepository(User);
    const courses = db.getRepository(Course);
    const registered = await http.post('/auth/register').send({ email, password }).expect(201);
    const id = registered.body.id;
    const student = await http.post('/auth/login').send({ email, password }).expect(200);
    const course = await courses.save(courses.create({ title: 'Inicial', level: 'beginner' }));
    const path = `/v1/courses/${course.id}`;
    try {
      const patch = (token: string, body: object) =>
        http.patch(path).set('Authorization', `Bearer ${token}`).send(body);
      await http.patch(path).send({ title: 'Anónimo' }).expect(401);
      const invalid = await patch(student.body.accessToken, { level: 'experto' }).expect(400);
      expect(invalid.body).toMatchObject({ statusCode: 400, path });
      expect(invalid.body.message.message).toEqual(expect.any(Array));
      await patch(student.body.accessToken, { title: 'Ajeno' }).expect(403);
      expect((await courses.findOneByOrFail({ id: course.id })).title).toBe('Inicial');

      await users.update(id, { role: UserRole.TEACHER });
      await courses.update(course.id, { createdByUserId: id });
      const owner = await http.post('/auth/login').send({ email, password }).expect(200);
      const updated = await patch(owner.body.accessToken, { title: 'Editado' }).expect(200);
      expect(updated.body).toMatchObject({ id: course.id, title: 'Editado' });
      expect((await courses.findOneByOrFail({ id: course.id })).title).toBe('Editado');
      await http.get(`/courses/${course.id}`).expect(404);
    } finally {
      await courses.delete(course.id);
    }
  });

  afterEach(async () => {
    if (app) {
      await app.get(DataSource).getRepository(User).delete({ email });
    }
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });
});
