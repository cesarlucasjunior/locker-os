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
interface TenantSummaryResponse {
  lockers: { total: number; online: number; offline: number };
  compartments: Record<string, number>;
  deliveries: Record<string, number>;
}
interface AdminSummaryResponse {
  tenants: { total: number; active: number; suspended: number };
  lockers: { total: number; online: number };
  leads: { total: number; recent: unknown[] };
  tenantsByPlan: Record<string, number>;
}

describe('Dashboard (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  const suffix = Date.now();
  const superAdminEmail = `super-dash-${suffix}@nucleo.dev`;
  const superAdminPassword = 'super-secret-123';
  const tenantSlug = `dash-tenant-${suffix}`;
  const adminPassword = 'admin-secret-123';

  let superToken: string;
  let tenantAdminToken: string;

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

    await request(app.getHttpServer())
      .post('/api/v1/tenants')
      .set('Authorization', `Bearer ${superToken}`)
      .send({
        name: tenantSlug,
        slug: tenantSlug,
        adminEmail: `admin@${tenantSlug}.dev`,
        adminPassword,
      })
      .expect(201);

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
      .send({ name: 'Condomínio Dashboard' })
      .expect(201);
    const condominiumId = (condRes.body as IdResponse).id;

    const lockerRes = await request(app.getHttpServer())
      .post('/api/v1/lockers')
      .set('Authorization', `Bearer ${tenantAdminToken}`)
      .send({ condominiumId, name: 'Locker Dashboard' })
      .expect(201);
    const lockerId = (lockerRes.body as IdResponse).id;
    await prisma.locker.update({
      where: { id: lockerId },
      data: { status: 'ONLINE' },
    });

    await request(app.getHttpServer())
      .post(`/api/v1/lockers/${lockerId}/compartments`)
      .set('Authorization', `Bearer ${tenantAdminToken}`)
      .send({ code: '01', size: 'M' })
      .expect(201);
    await request(app.getHttpServer())
      .post(`/api/v1/lockers/${lockerId}/compartments`)
      .set('Authorization', `Bearer ${tenantAdminToken}`)
      .send({ code: '02', size: 'M' })
      .expect(201);
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /dashboard/summary reflete lockers e compartimentos do tenant', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/dashboard/summary')
      .set('Authorization', `Bearer ${tenantAdminToken}`)
      .expect(200);
    const summary = res.body as TenantSummaryResponse;
    expect(summary.lockers).toEqual({ total: 1, online: 1, offline: 0 });
    expect(summary.compartments.AVAILABLE).toBe(2);
  });

  it('SUPER_ADMIN não acessa /dashboard/summary (não tem tenant)', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/dashboard/summary')
      .set('Authorization', `Bearer ${superToken}`)
      .expect(403);
  });

  it('GET /dashboard/admin-summary é só pra SUPER_ADMIN e conta o tenant recém-criado', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/dashboard/admin-summary')
      .set('Authorization', `Bearer ${tenantAdminToken}`)
      .expect(403);

    const res = await request(app.getHttpServer())
      .get('/api/v1/dashboard/admin-summary')
      .set('Authorization', `Bearer ${superToken}`)
      .expect(200);
    const summary = res.body as AdminSummaryResponse;
    expect(summary.tenants.total).toBeGreaterThanOrEqual(1);
    expect(summary.lockers.total).toBeGreaterThanOrEqual(1);
    expect(summary.tenantsByPlan.STARTER).toBeGreaterThanOrEqual(1);
  });
});
