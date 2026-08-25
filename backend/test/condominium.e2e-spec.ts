import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { hashPassword } from '../src/common/crypto/password.util';

interface TokenPairResponse {
  accessToken: string;
}

describe('Condominium/Locker/Resident (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  const suffix = Date.now();
  const superAdminEmail = `super-cond-${suffix}@nucleo.dev`;
  const superAdminPassword = 'super-secret-123';
  const adminPassword = 'admin-secret-123';

  const tenantASlug = `cond-tenant-a-${suffix}`;
  const tenantBSlug = `cond-tenant-b-${suffix}`;

  let tokenA: string;
  let tokenB: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1', { exclude: ['health'] });
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();

    prisma = app.get(PrismaService);
    await prisma.user.create({
      data: {
        email: superAdminEmail,
        passwordHash: await hashPassword(superAdminPassword),
        role: 'SUPER_ADMIN',
      },
    });

    const superLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: superAdminEmail, password: superAdminPassword })
      .expect(200);
    const superToken = (superLogin.body as TokenPairResponse).accessToken;

    for (const slug of [tenantASlug, tenantBSlug]) {
      await request(app.getHttpServer())
        .post('/api/v1/tenants')
        .set('Authorization', `Bearer ${superToken}`)
        .send({
          name: slug,
          slug,
          adminEmail: `admin@${slug}.dev`,
          adminPassword,
          planCode: 'ENTERPRISE' as const,
        })
        .expect(201);
    }

    const loginA = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        email: `admin@${tenantASlug}.dev`,
        password: adminPassword,
        tenantSlug: tenantASlug,
      })
      .expect(200);
    tokenA = (loginA.body as TokenPairResponse).accessToken;

    const loginB = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        email: `admin@${tenantBSlug}.dev`,
        password: adminPassword,
        tenantSlug: tenantBSlug,
      })
      .expect(200);
    tokenB = (loginB.body as TokenPairResponse).accessToken;
  });

  afterAll(async () => {
    await app.close();
  });

  it('fluxo completo: condomínio -> unidade -> morador, locker -> compartimento', async () => {
    const condRes = await request(app.getHttpServer())
      .post('/api/v1/condominiums')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ name: 'Residencial Horizonte' })
      .expect(201);
    const condominiumId = (condRes.body as { id: string }).id;

    const unitRes = await request(app.getHttpServer())
      .post(`/api/v1/condominiums/${condominiumId}/units`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ identifier: 'Apto 302' })
      .expect(201);
    const unitId = (unitRes.body as { id: string }).id;

    await request(app.getHttpServer())
      .post('/api/v1/residents')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ unitId, name: 'Maria Silva', phone: '+5511999999999' })
      .expect(201);

    const lockerRes = await request(app.getHttpServer())
      .post('/api/v1/lockers')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ condominiumId, name: 'Locker Portaria' })
      .expect(201);
    const lockerId = (lockerRes.body as { id: string }).id;

    await request(app.getHttpServer())
      .post(`/api/v1/lockers/${lockerId}/compartments`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ code: '03', size: 'M' })
      .expect(201);

    const lockerDetail = await request(app.getHttpServer())
      .get(`/api/v1/lockers/${lockerId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(
      (lockerDetail.body as { compartments: unknown[] }).compartments,
    ).toHaveLength(1);

    const residentsList = await request(app.getHttpServer())
      .get(`/api/v1/residents?unitId=${unitId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(residentsList.body).toHaveLength(1);
  });

  describe('isolamento entre tenants', () => {
    let condominiumId: string;
    let unitId: string;
    let lockerId: string;

    beforeAll(async () => {
      const condRes = await request(app.getHttpServer())
        .post('/api/v1/condominiums')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ name: 'Condomínio Isolamento A' })
        .expect(201);
      condominiumId = (condRes.body as { id: string }).id;

      const unitRes = await request(app.getHttpServer())
        .post(`/api/v1/condominiums/${condominiumId}/units`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ identifier: 'Apto 101' })
        .expect(201);
      unitId = (unitRes.body as { id: string }).id;

      const lockerRes = await request(app.getHttpServer())
        .post('/api/v1/lockers')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ condominiumId, name: 'Locker A' })
        .expect(201);
      lockerId = (lockerRes.body as { id: string }).id;
    });

    it('tenant B não consegue ver o condomínio do tenant A (404, não 403)', async () => {
      await request(app.getHttpServer())
        .get(`/api/v1/condominiums/${condominiumId}`)
        .set('Authorization', `Bearer ${tokenB}`)
        .expect(404);
    });

    it('tenant B não consegue criar unidade dentro do condomínio do tenant A', async () => {
      await request(app.getHttpServer())
        .post(`/api/v1/condominiums/${condominiumId}/units`)
        .set('Authorization', `Bearer ${tokenB}`)
        .send({ identifier: 'Invasão 1' })
        .expect(404);
    });

    it('tenant B não consegue criar locker apontando para condomínio do tenant A', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/lockers')
        .set('Authorization', `Bearer ${tokenB}`)
        .send({ condominiumId, name: 'Locker invasor' })
        .expect(404);
    });

    it('tenant B não vê moradores da unidade do tenant A (lista vazia, não erro)', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/residents')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ unitId, name: 'João Souza', phone: '+5511988888888' })
        .expect(201);

      const res = await request(app.getHttpServer())
        .get(`/api/v1/residents?unitId=${unitId}`)
        .set('Authorization', `Bearer ${tokenB}`)
        .expect(200);
      expect(res.body).toEqual([]);
    });

    it('tenant B não consegue ver o locker do tenant A', async () => {
      await request(app.getHttpServer())
        .get(`/api/v1/lockers/${lockerId}`)
        .set('Authorization', `Bearer ${tokenB}`)
        .expect(404);
    });
  });
});
