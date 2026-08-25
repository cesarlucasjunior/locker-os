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
interface StoreResponse {
  delivery: { id: string };
  pickupToken: { token: string; expiresAt: string };
}
interface PreviewResponse {
  condominiumName: string;
  compartmentCode: string | null;
  deliveryStatus: string;
}
interface AuthorizeResponse {
  status: string;
  authorizationId?: string;
  reason?: string;
}

async function waitFor(
  predicate: () => Promise<boolean>,
  timeoutMs = 3000,
  intervalMs = 50,
) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await predicate()) return;
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
  throw new Error(`waitFor: condição não satisfeita em ${timeoutMs}ms`);
}

describe('Pickup flow completo (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  const suffix = Date.now();
  const superAdminEmail = `super-pk-${suffix}@nucleo.dev`;
  const superAdminPassword = 'super-secret-123';
  const adminPassword = 'admin-secret-123';
  const tenantSlug = `pk-tenant-${suffix}`;

  let tokenA: string;

  async function createStoredDelivery() {
    const condRes = await request(app.getHttpServer())
      .post('/api/v1/condominiums')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ name: `Condomínio ${Math.random()}` })
      .expect(201);
    const condominiumId = (condRes.body as IdResponse).id;

    const unitRes = await request(app.getHttpServer())
      .post(`/api/v1/condominiums/${condominiumId}/units`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ identifier: `Apto ${Math.floor(Math.random() * 10000)}` })
      .expect(201);
    const unitId = (unitRes.body as IdResponse).id;

    const residentRes = await request(app.getHttpServer())
      .post('/api/v1/residents')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ unitId, name: 'Morador Pickup', phone: '+5511998887777' })
      .expect(201);
    const residentId = (residentRes.body as IdResponse).id;

    const lockerRes = await request(app.getHttpServer())
      .post('/api/v1/lockers')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ condominiumId, name: 'Locker Pickup' })
      .expect(201);
    const lockerId = (lockerRes.body as IdResponse).id;
    await prisma.locker.update({
      where: { id: lockerId },
      data: { status: 'ONLINE' },
    });

    await request(app.getHttpServer())
      .post(`/api/v1/lockers/${lockerId}/compartments`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ code: '01', size: 'M' })
      .expect(201);

    const deliveryRes = await request(app.getHttpServer())
      .post('/api/v1/deliveries')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ residentId, size: 'M' })
      .expect(201);
    const deliveryId = (deliveryRes.body as IdResponse).id;

    const storeRes = await request(app.getHttpServer())
      .post(`/api/v1/deliveries/${deliveryId}/mark-stored`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(201);
    const { pickupToken } = storeRes.body as StoreResponse;

    return { deliveryId, token: pickupToken.token };
  }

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

    const loginA = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        email: `admin@${tenantSlug}.dev`,
        password: adminPassword,
        tenantSlug,
      })
      .expect(200);
    tokenA = (loginA.body as TokenPairResponse).accessToken;
  });

  afterAll(async () => {
    // Dá tempo dos ciclos de porta/handlers de evento disparados por
    // fire-and-forget (setTimeout, EventEmitter2.emit não aguardado)
    // terminarem antes de desconectar o Prisma — senão eles tentam usar
    // uma conexão já fechada e poluem o log com erros inofensivos.
    await new Promise((resolve) => setTimeout(resolve, 800));
    await app.close();
  });

  it('token inválido: resposta genérica, sem revelar o motivo', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/pickup/token-que-nao-existe')
      .expect(404);
  });

  it('fluxo completo: preview -> autoriza -> abre -> fecha -> PICKED_UP', async () => {
    const { deliveryId, token } = await createStoredDelivery();

    const previewRes = await request(app.getHttpServer())
      .get(`/api/v1/pickup/${token}`)
      .expect(200);
    const preview = previewRes.body as PreviewResponse;
    expect(preview.compartmentCode).toBe('01');
    expect(preview.deliveryStatus).toBe('STORED');

    const authorizeRes = await request(app.getHttpServer())
      .post(`/api/v1/pickup/${token}/authorize`)
      .expect(200);
    const authResult = authorizeRes.body as AuthorizeResponse;
    expect(authResult.status).toBe('OPEN_COMMAND_SENT');
    expect(authResult.authorizationId).toBeTruthy();

    const deliveryAfterAuth = await prisma.delivery.findUniqueOrThrow({
      where: { id: deliveryId },
    });
    expect(deliveryAfterAuth.status).toBe('PICKUP_PENDING');

    await waitFor(async () => {
      const auth = await prisma.pickupAuthorization.findUniqueOrThrow({
        where: { id: authResult.authorizationId! },
      });
      return auth.status === 'COMPLETED';
    });

    const finalDelivery = await prisma.delivery.findUniqueOrThrow({
      where: { id: deliveryId },
    });
    expect(finalDelivery.status).toBe('PICKED_UP');
    expect(finalDelivery.pickedUpAt).not.toBeNull();

    const compartment = await prisma.compartment.findFirstOrThrow({
      where: { deliveries: { some: { id: deliveryId } } },
    });
    expect(compartment.status).toBe('AVAILABLE');

    const tokenRow = await prisma.pickupToken.findFirst({
      where: { deliveryId },
    });
    expect(tokenRow!.revokedAt).not.toBeNull();

    // Token revogado após a retirada: link não funciona mais, resposta genérica.
    await request(app.getHttpServer())
      .get(`/api/v1/pickup/${token}`)
      .expect(404);
  });

  it('duplo toque em "retirar" nunca cria mais de uma autorização pra mesma entrega', async () => {
    const { deliveryId, token } = await createStoredDelivery();

    // Dispara duas chamadas em sequência imediata (sem esperar o ciclo de
    // porta terminar). Dependendo da carga da máquina, a segunda pode cair
    // na janela "ainda ativa" (mesmo authorizationId) ou na janela "já
    // concluída" (link já revogado, 404 genérico) — as duas são corretas.
    // O que nunca pode acontecer é uma segunda autorização sendo criada.
    const res1 = await request(app.getHttpServer()).post(
      `/api/v1/pickup/${token}/authorize`,
    );
    const res2 = await request(app.getHttpServer()).post(
      `/api/v1/pickup/${token}/authorize`,
    );

    expect(res1.status).toBe(200);
    expect([200, 404]).toContain(res2.status);
    if (res2.status === 200) {
      const body1 = res1.body as AuthorizeResponse;
      const body2 = res2.body as AuthorizeResponse;
      expect(body1.authorizationId).toBe(body2.authorizationId);
    }

    const authorizations = await prisma.pickupAuthorization.findMany({
      where: { deliveryId },
    });
    expect(authorizations).toHaveLength(1);
  });

  it('locker offline: autorização é criada mas comando falha, entrega não avança', async () => {
    const { deliveryId, token } = await createStoredDelivery();
    const delivery = await prisma.delivery.findUniqueOrThrow({
      where: { id: deliveryId },
    });
    await prisma.locker.updateMany({
      where: { compartments: { some: { id: delivery.compartmentId! } } },
      data: { status: 'OFFLINE' },
    });

    const res = await request(app.getHttpServer())
      .post(`/api/v1/pickup/${token}/authorize`)
      .expect(200);
    const result = res.body as AuthorizeResponse;
    expect(result.status).toBe('FAILED');
    expect(result.reason).toBe('LOCKER_OFFLINE');

    const deliveryAfter = await prisma.delivery.findUniqueOrThrow({
      where: { id: deliveryId },
    });
    expect(deliveryAfter.status).toBe('STORED');
  });
});
