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
interface DeliveryResponse {
  id: string;
  status: string;
  compartmentId: string | null;
}

describe('Delivery + allocation + pickup token (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  const suffix = Date.now();
  const superAdminEmail = `super-del-${suffix}@nucleo.dev`;
  const superAdminPassword = 'super-secret-123';
  const adminPassword = 'admin-secret-123';

  const tenantASlug = `del-tenant-a-${suffix}`;
  const tenantBSlug = `del-tenant-b-${suffix}`;

  let tokenA: string;
  let tokenB: string;

  async function setupCondoWithLocker(
    token: string,
    compartments: { code: string; size: string }[],
  ) {
    const condRes = await request(app.getHttpServer())
      .post('/api/v1/condominiums')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: `Condomínio ${Math.random()}` })
      .expect(201);
    const condominiumId = (condRes.body as IdResponse).id;

    const unitRes = await request(app.getHttpServer())
      .post(`/api/v1/condominiums/${condominiumId}/units`)
      .set('Authorization', `Bearer ${token}`)
      .send({ identifier: `Apto ${Math.floor(Math.random() * 1000)}` })
      .expect(201);
    const unitId = (unitRes.body as IdResponse).id;

    const residentRes = await request(app.getHttpServer())
      .post('/api/v1/residents')
      .set('Authorization', `Bearer ${token}`)
      .send({ unitId, name: 'Morador Teste', phone: '+5511999990000' })
      .expect(201);
    const residentId = (residentRes.body as IdResponse).id;

    const lockerRes = await request(app.getHttpServer())
      .post('/api/v1/lockers')
      .set('Authorization', `Bearer ${token}`)
      .send({ condominiumId, name: 'Locker Teste' })
      .expect(201);
    const lockerId = (lockerRes.body as IdResponse).id;

    // O locker nasce OFFLINE; força ONLINE direto no banco (device real fica pra Fase 5).
    await prisma.locker.update({
      where: { id: lockerId },
      data: { status: 'ONLINE' },
    });

    for (const c of compartments) {
      await request(app.getHttpServer())
        .post(`/api/v1/lockers/${lockerId}/compartments`)
        .set('Authorization', `Bearer ${token}`)
        .send(c)
        .expect(201);
    }

    return { condominiumId, unitId, residentId, lockerId };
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

  it('fluxo feliz: cria -> aloca menor compartimento compatível -> marca STORED -> emite pickup token', async () => {
    const { residentId } = await setupCondoWithLocker(tokenA, [
      { code: '01', size: 'L' },
      { code: '02', size: 'M' },
    ]);

    const createRes = await request(app.getHttpServer())
      .post('/api/v1/deliveries')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ residentId, size: 'S' })
      .expect(201);
    const delivery = createRes.body as DeliveryResponse;
    expect(delivery.status).toBe('ALLOCATED');
    expect(delivery.compartmentId).toBeTruthy();

    // Compartimento alocado deve ser o menor compatível (M), não o L.
    const compartment = await prisma.compartment.findUniqueOrThrow({
      where: { id: delivery.compartmentId! },
    });
    expect(compartment.size).toBe('M');
    expect(compartment.status).toBe('RESERVED');

    const storeRes = await request(app.getHttpServer())
      .post(`/api/v1/deliveries/${delivery.id}/mark-stored`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(201);

    const body = storeRes.body as {
      delivery: DeliveryResponse;
      pickupToken: { token: string; expiresAt: string };
    };
    expect(body.delivery.status).toBe('STORED');
    expect(typeof body.pickupToken.token).toBe('string');
    expect(body.pickupToken.token.length).toBeGreaterThan(20);

    const compartmentAfterStore = await prisma.compartment.findUniqueOrThrow({
      where: { id: delivery.compartmentId! },
    });
    expect(compartmentAfterStore.status).toBe('OCCUPIED');

    const tokenRow = await prisma.pickupToken.findFirst({
      where: { deliveryId: delivery.id },
    });
    expect(tokenRow).not.toBeNull();
    expect(tokenRow!.revokedAt).toBeNull();
  });

  it('regenerar link de pickup: revoga o antigo, emite um novo, exige STORED/PICKUP_PENDING', async () => {
    const { residentId } = await setupCondoWithLocker(tokenA, [
      { code: '01', size: 'M' },
    ]);

    const createRes = await request(app.getHttpServer())
      .post('/api/v1/deliveries')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ residentId, size: 'M' })
      .expect(201);
    const delivery = createRes.body as DeliveryResponse;

    // Sem link de retirada ainda gerado (ALLOCATED) — regenerar não faz sentido.
    await request(app.getHttpServer())
      .post(`/api/v1/deliveries/${delivery.id}/regenerate-pickup-link`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(409);

    const storeRes = await request(app.getHttpServer())
      .post(`/api/v1/deliveries/${delivery.id}/mark-stored`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(201);
    const original = (storeRes.body as { pickupToken: { token: string } })
      .pickupToken;

    // O link original funciona antes de regenerar.
    await request(app.getHttpServer())
      .get(`/api/v1/pickup/${original.token}`)
      .expect(200);

    const regenRes = await request(app.getHttpServer())
      .post(`/api/v1/deliveries/${delivery.id}/regenerate-pickup-link`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(201);
    const regenerated = (regenRes.body as { pickupToken: { token: string } })
      .pickupToken;
    expect(regenerated.token).not.toBe(original.token);

    // Link antigo para de funcionar (revogado); link novo funciona.
    await request(app.getHttpServer())
      .get(`/api/v1/pickup/${original.token}`)
      .expect(404);
    await request(app.getHttpServer())
      .get(`/api/v1/pickup/${regenerated.token}`)
      .expect(200);

    // Só um token ativo por entrega.
    const activeTokens = await prisma.pickupToken.findMany({
      where: { deliveryId: delivery.id, revokedAt: null },
    });
    expect(activeTokens).toHaveLength(1);
  });

  it('sem compartimento compatível disponível: entrega fica FAILED', async () => {
    const { residentId } = await setupCondoWithLocker(tokenA, [
      { code: '01', size: 'S' },
    ]);

    const res = await request(app.getHttpServer())
      .post('/api/v1/deliveries')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ residentId, size: 'L' })
      .expect(201);

    expect((res.body as DeliveryResponse).status).toBe('FAILED');
    expect((res.body as DeliveryResponse).compartmentId).toBeNull();
  });

  it('cancelar uma entrega ALLOCATED libera o compartimento e revoga o pickup token', async () => {
    const { residentId } = await setupCondoWithLocker(tokenA, [
      { code: '01', size: 'M' },
    ]);

    const createRes = await request(app.getHttpServer())
      .post('/api/v1/deliveries')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ residentId, size: 'M' })
      .expect(201);
    const delivery = createRes.body as DeliveryResponse;
    expect(delivery.status).toBe('ALLOCATED');

    await request(app.getHttpServer())
      .post(`/api/v1/deliveries/${delivery.id}/mark-stored`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/v1/deliveries/${delivery.id}/cancel`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(201);

    const compartment = await prisma.compartment.findUniqueOrThrow({
      where: { id: delivery.compartmentId! },
    });
    expect(compartment.status).toBe('AVAILABLE');

    const tokenRow = await prisma.pickupToken.findFirst({
      where: { deliveryId: delivery.id },
    });
    expect(tokenRow!.revokedAt).not.toBeNull();

    // Não pode cancelar de novo.
    await request(app.getHttpServer())
      .post(`/api/v1/deliveries/${delivery.id}/cancel`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(409);
  });

  it('concorrência: duas entregas disputando o único compartimento compatível - só uma aloca', async () => {
    const { residentId } = await setupCondoWithLocker(tokenA, [
      { code: '01', size: 'M' },
    ]);

    const [res1, res2] = await Promise.all([
      request(app.getHttpServer())
        .post('/api/v1/deliveries')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ residentId, size: 'M' }),
      request(app.getHttpServer())
        .post('/api/v1/deliveries')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ residentId, size: 'M' }),
    ]);

    const statuses = [
      res1.body as DeliveryResponse,
      res2.body as DeliveryResponse,
    ]
      .map((d) => d.status)
      .sort();
    expect(statuses).toEqual(['ALLOCATED', 'FAILED']);
  });

  it('isolamento: tenant B não consegue criar entrega para morador do tenant A', async () => {
    const { residentId } = await setupCondoWithLocker(tokenA, [
      { code: '01', size: 'M' },
    ]);

    await request(app.getHttpServer())
      .post('/api/v1/deliveries')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ residentId, size: 'M' })
      .expect(404);
  });
});
