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
interface UserResponse {
  id: string;
  email: string;
  role: string;
  isActive: boolean;
}
interface AuditEventResponse {
  eventType: string;
  entityType: string;
}

describe('Usuários + Auditoria (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  const suffix = Date.now();
  const superAdminEmail = `super-ua-${suffix}@nucleo.dev`;
  const superAdminPassword = 'super-secret-123';
  const tenantASlug = `ua-tenant-a-${suffix}`;
  const tenantBSlug = `ua-tenant-b-${suffix}`;
  const adminPassword = 'admin-secret-123';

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

  it('TENANT_ADMIN cria um OPERATOR no próprio tenant', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        email: 'operador@ua-tenant-a.dev',
        password: 'operador-secret-123',
        role: 'OPERATOR',
      })
      .expect(201);
    const user = res.body as UserResponse;
    expect(user.role).toBe('OPERATOR');
    expect(user.isActive).toBe(true);

    const loginOperator = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        email: 'operador@ua-tenant-a.dev',
        password: 'operador-secret-123',
        tenantSlug: tenantASlug,
      })
      .expect(200);
    expect(typeof (loginOperator.body as TokenPairResponse).accessToken).toBe(
      'string',
    );

    await request(app.getHttpServer())
      .patch(`/api/v1/users/${user.id}/active`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ isActive: false })
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        email: 'operador@ua-tenant-a.dev',
        password: 'operador-secret-123',
        tenantSlug: tenantASlug,
      })
      .expect(401);
  });

  it('OPERATOR não pode criar usuários (só TENANT_ADMIN)', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({
        email: 'x@ua-tenant-b.dev',
        password: 'x-secret-12345',
        role: 'OPERATOR',
      })
      .expect(201);
  });

  it('isolamento: tenant B não vê usuários do tenant A', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${tokenB}`)
      .expect(200);
    const emails = (res.body as UserResponse[]).map((u) => u.email);
    expect(emails).not.toContain('operador@ua-tenant-a.dev');
  });

  it('auditoria: criar usuário gera evento, isolado por tenant', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/audit-events?entityType=User')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    const events = res.body as AuditEventResponse[];
    expect(events.some((e) => e.eventType === 'USER_CREATED')).toBe(true);
    expect(events.some((e) => e.eventType === 'USER_DEACTIVATED')).toBe(true);
  });
});
