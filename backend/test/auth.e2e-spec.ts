import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { hashPassword } from '../src/common/crypto/password.util';

interface TokenPairResponse {
  accessToken: string;
  refreshToken: string;
}

interface MeResponse {
  userId: string;
  tenantId: string | null;
  role: string;
}

describe('Auth + Tenancy (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  const suffix = Date.now();
  const superAdminEmail = `super-${suffix}@nucleo.dev`;
  const superAdminPassword = 'super-secret-123';

  const tenantASlug = `tenant-a-${suffix}`;
  const tenantBSlug = `tenant-b-${suffix}`;
  const adminPassword = 'admin-secret-123';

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
  });

  afterAll(async () => {
    await app.close();
  });

  async function loginSuperAdmin() {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: superAdminEmail, password: superAdminPassword })
      .expect(200);
    return (res.body as TokenPairResponse).accessToken;
  }

  it('cria dois tenants isolados via SUPER_ADMIN', async () => {
    const token = await loginSuperAdmin();

    await request(app.getHttpServer())
      .post('/api/v1/tenants')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Tenant A',
        slug: tenantASlug,
        adminEmail: `admin@${tenantASlug}.dev`,
        adminPassword,
        planCode: 'ENTERPRISE' as const,
      })
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/v1/tenants')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Tenant B',
        slug: tenantBSlug,
        adminEmail: `admin@${tenantBSlug}.dev`,
        adminPassword,
        planCode: 'ENTERPRISE' as const,
      })
      .expect(201);
  });

  it('rejeita criação de tenant sem role SUPER_ADMIN', async () => {
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        email: `admin@${tenantASlug}.dev`,
        password: adminPassword,
        tenantSlug: tenantASlug,
      })
      .expect(200);
    const { accessToken } = loginRes.body as TokenPairResponse;

    await request(app.getHttpServer())
      .post('/api/v1/tenants')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        name: 'Tenant C',
        slug: `tenant-c-${suffix}`,
        adminEmail: 'x@x.dev',
        adminPassword,
        planCode: 'ENTERPRISE' as const,
      })
      .expect(403);
  });

  it('não permite login cruzando tenant errado (isolamento)', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        email: `admin@${tenantASlug}.dev`,
        password: adminPassword,
        tenantSlug: tenantBSlug, // slug errado para este e-mail
      })
      .expect(401);
  });

  it('/auth/me reflete o tenant correto do token', async () => {
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        email: `admin@${tenantASlug}.dev`,
        password: adminPassword,
        tenantSlug: tenantASlug,
      })
      .expect(200);

    const tenantA = await prisma.tenant.findUniqueOrThrow({
      where: { slug: tenantASlug },
    });
    const { accessToken } = loginRes.body as TokenPairResponse;

    const meRes = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    const me = meRes.body as MeResponse;
    expect(me.tenantId).toBe(tenantA.id);
    expect(me.role).toBe('TENANT_ADMIN');
  });

  it('rejeita acesso sem token', async () => {
    await request(app.getHttpServer()).get('/api/v1/auth/me').expect(401);
  });

  describe('rotação e replay de refresh token', () => {
    it('rotaciona o refresh token e revoga toda a cadeia em caso de reuso', async () => {
      const loginRes = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({
          email: `admin@${tenantASlug}.dev`,
          password: adminPassword,
          tenantSlug: tenantASlug,
        })
        .expect(200);

      const refreshToken1 = (loginRes.body as TokenPairResponse).refreshToken;

      const refreshRes1 = await request(app.getHttpServer())
        .post('/api/v1/auth/refresh')
        .send({ refreshToken: refreshToken1 })
        .expect(200);
      const refreshToken2 = (refreshRes1.body as TokenPairResponse)
        .refreshToken;
      expect(refreshToken2).not.toBe(refreshToken1);

      // Reuso do token já rotacionado (refreshToken1): deve falhar e revogar a cadeia inteira.
      await request(app.getHttpServer())
        .post('/api/v1/auth/refresh')
        .send({ refreshToken: refreshToken1 })
        .expect(401);

      // Como consequência, o token que era válido (refreshToken2) também deve ter sido revogado.
      await request(app.getHttpServer())
        .post('/api/v1/auth/refresh')
        .send({ refreshToken: refreshToken2 })
        .expect(401);
    });

    it('logout revoga o refresh token', async () => {
      const loginRes = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({
          email: `admin@${tenantASlug}.dev`,
          password: adminPassword,
          tenantSlug: tenantASlug,
        })
        .expect(200);

      const { refreshToken } = loginRes.body as TokenPairResponse;

      await request(app.getHttpServer())
        .post('/api/v1/auth/logout')
        .send({ refreshToken })
        .expect(204);

      await request(app.getHttpServer())
        .post('/api/v1/auth/refresh')
        .send({ refreshToken })
        .expect(401);
    });
  });
});
