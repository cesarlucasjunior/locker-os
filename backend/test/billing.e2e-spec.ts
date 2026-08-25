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
interface IdResponse {
  id: string;
}
interface TenantResponse {
  id: string;
}
interface SubscriptionResponse {
  status: string;
  plan: { code: string; maxLockers: number | null };
}

describe('Billing mínimo — planos e limite de lockers (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  const suffix = Date.now();
  const superAdminEmail = `super-bill-${suffix}@nucleo.dev`;
  const superAdminPassword = 'super-secret-123';
  const tenantSlug = `bill-tenant-${suffix}`;
  const adminPassword = 'admin-secret-123';

  let superToken: string;
  let tenantAdminToken: string;
  let tenantId: string;
  let condominiumId: string;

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
    superToken = (superLogin.body as TokenPairResponse).accessToken;

    // Sem planCode: deve cair no default STARTER (limite 3).
    const tenantRes = await request(app.getHttpServer())
      .post('/api/v1/tenants')
      .set('Authorization', `Bearer ${superToken}`)
      .send({
        name: tenantSlug,
        slug: tenantSlug,
        adminEmail: `admin@${tenantSlug}.dev`,
        adminPassword,
      })
      .expect(201);
    tenantId = (tenantRes.body as TenantResponse).id;

    const tenantLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        email: `admin@${tenantSlug}.dev`,
        password: adminPassword,
        tenantSlug,
      })
      .expect(200);
    tenantAdminToken = (tenantLogin.body as TokenPairResponse).accessToken;

    const condRes = await request(app.getHttpServer())
      .post('/api/v1/condominiums')
      .set('Authorization', `Bearer ${tenantAdminToken}`)
      .send({ name: 'Condomínio Billing' })
      .expect(201);
    condominiumId = (condRes.body as IdResponse).id;
  });

  afterAll(async () => {
    await app.close();
  });

  it('tenant novo sem planCode cai no STARTER (limite 3)', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/tenants/me/subscription')
      .set('Authorization', `Bearer ${tenantAdminToken}`)
      .expect(200);
    const sub = res.body as SubscriptionResponse;
    expect(sub.plan.code).toBe('STARTER');
    expect(sub.plan.maxLockers).toBe(3);
    expect(sub.status).toBe('ACTIVE');
  });

  it('bloqueia criar o 4º locker no plano STARTER, e libera depois de trocar pra PRO', async () => {
    for (let i = 0; i < 3; i++) {
      await request(app.getHttpServer())
        .post('/api/v1/lockers')
        .set('Authorization', `Bearer ${tenantAdminToken}`)
        .send({ condominiumId, name: `Locker ${i}` })
        .expect(201);
    }

    await request(app.getHttpServer())
      .post('/api/v1/lockers')
      .set('Authorization', `Bearer ${tenantAdminToken}`)
      .send({ condominiumId, name: 'Locker excedente' })
      .expect(409);

    await request(app.getHttpServer())
      .patch(`/api/v1/tenants/${tenantId}/plan`)
      .set('Authorization', `Bearer ${superToken}`)
      .send({ planCode: 'PRO' })
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/v1/lockers')
      .set('Authorization', `Bearer ${tenantAdminToken}`)
      .send({ condominiumId, name: 'Locker liberado pelo PRO' })
      .expect(201);
  });

  it('TENANT_ADMIN não pode trocar o próprio plano', async () => {
    await request(app.getHttpServer())
      .patch(`/api/v1/tenants/${tenantId}/plan`)
      .set('Authorization', `Bearer ${tenantAdminToken}`)
      .send({ planCode: 'ENTERPRISE' })
      .expect(403);
  });

  it('não deixa voltar pra um plano cujo limite já foi ultrapassado', async () => {
    // Nesse ponto o tenant já tem 4 lockers (3 do STARTER + 1 liberado pelo PRO).
    await request(app.getHttpServer())
      .patch(`/api/v1/tenants/${tenantId}/plan`)
      .set('Authorization', `Bearer ${superToken}`)
      .send({ planCode: 'STARTER' })
      .expect(409);
  });
});
