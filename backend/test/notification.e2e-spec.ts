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
  pickupToken: { token: string };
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

describe('Notificação (WhatsApp fake) (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  const suffix = Date.now();
  const superAdminEmail = `super-nt-${suffix}@nucleo.dev`;
  const superAdminPassword = 'super-secret-123';
  const adminPassword = 'admin-secret-123';
  const tenantSlug = `nt-tenant-${suffix}`;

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
      .send({ unitId, name: 'Morador Notificação', phone: '+5511997776666' })
      .expect(201);
    const residentId = (residentRes.body as IdResponse).id;

    const lockerRes = await request(app.getHttpServer())
      .post('/api/v1/lockers')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ condominiumId, name: 'Locker Notificação' })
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

    return { deliveryId, residentId, lockerId, token: pickupToken.token };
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
    await new Promise((resolve) => setTimeout(resolve, 800));
    await app.close();
  });

  it('STORED dispara notificação DELIVERY_AVAILABLE (fake WhatsApp)', async () => {
    const { deliveryId, residentId } = await createStoredDelivery();

    await waitFor(async () => {
      const count = await prisma.notification.count({
        where: { deliveryId, type: 'DELIVERY_AVAILABLE' },
      });
      return count === 1;
    });

    const notification = await prisma.notification.findFirstOrThrow({
      where: { deliveryId, type: 'DELIVERY_AVAILABLE' },
    });
    expect(notification.residentId).toBe(residentId);
    expect(notification.status).toBe('SENT');
    expect(notification.providerMessageId).toBeTruthy();
  });

  it('retirada completa dispara notificação PICKUP_CONFIRMATION', async () => {
    const { deliveryId, token } = await createStoredDelivery();

    await request(app.getHttpServer())
      .post(`/api/v1/pickup/${token}/authorize`)
      .expect(200);

    await waitFor(async () => {
      const delivery = await prisma.delivery.findUniqueOrThrow({
        where: { id: deliveryId },
      });
      return delivery.status === 'PICKED_UP';
    });

    await waitFor(async () => {
      const count = await prisma.notification.count({
        where: { deliveryId, type: 'PICKUP_CONFIRMATION' },
      });
      return count === 1;
    });
  });

  it('locker offline no momento da retirada dispara notificação ERROR', async () => {
    const { deliveryId, lockerId, token } = await createStoredDelivery();
    await prisma.locker.update({
      where: { id: lockerId },
      data: { status: 'OFFLINE' },
    });

    await request(app.getHttpServer())
      .post(`/api/v1/pickup/${token}/authorize`)
      .expect(200);

    await waitFor(async () => {
      const count = await prisma.notification.count({
        where: { deliveryId, type: 'ERROR' },
      });
      return count === 1;
    });
  });

  it('notificationId é único no banco (idempotência estrutural)', async () => {
    const notification = await prisma.notification.findFirstOrThrow();
    await expect(
      prisma.notification.create({
        data: {
          notificationId: notification.notificationId,
          tenantId: notification.tenantId,
          residentId: notification.residentId,
          type: 'DELIVERY_AVAILABLE',
          status: 'SENT',
        },
      }),
    ).rejects.toThrow();
  });
});
