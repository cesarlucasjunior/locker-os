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
interface LeadResponse {
  id: string;
  name: string;
  company: string;
  email: string;
}

describe('Leads (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  const suffix = Date.now();
  const superAdminEmail = `super-lead-${suffix}@nucleo.dev`;
  const superAdminPassword = 'super-secret-123';
  const tenantSlug = `lead-tenant-${suffix}`;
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
        planCode: 'ENTERPRISE' as const,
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
  });

  afterAll(async () => {
    await app.close();
  });

  it('POST /leads é público e persiste sem exigir autenticação', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/leads')
      .send({
        name: 'Fulano da Silva',
        company: 'Lockers Ltda',
        email: 'fulano@lockers.example',
        whatsapp: '+5511999998888',
        lockerCount: 12,
        operationType: 'condomínio residencial',
        message: 'Queremos testar um piloto.',
      })
      .expect(201);
    const lead = res.body as LeadResponse;
    expect(lead.id).toBeTruthy();
    expect(lead.email).toBe('fulano@lockers.example');

    const stored = await prisma.lead.findUnique({ where: { id: lead.id } });
    expect(stored).not.toBeNull();
  });

  it('POST /leads rejeita payload inválido', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/leads')
      .send({ name: 'A', company: 'B', email: 'not-an-email' })
      .expect(400);
  });

  it('GET /leads exige SUPER_ADMIN — TENANT_ADMIN não acessa', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/leads')
      .set('Authorization', `Bearer ${tenantAdminToken}`)
      .expect(403);
  });

  it('GET /leads lista pra SUPER_ADMIN', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/leads')
      .set('Authorization', `Bearer ${superToken}`)
      .expect(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect((res.body as LeadResponse[]).length).toBeGreaterThan(0);
  });
});
