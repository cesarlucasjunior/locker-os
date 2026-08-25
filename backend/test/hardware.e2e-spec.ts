import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { hashPassword } from '../src/common/crypto/password.util';
import { HARDWARE_GATEWAY } from '../src/hardware/hardware-gateway.interface';
import type { HardwareGateway } from '../src/hardware/hardware-gateway.interface';
import { HardwareEventService } from '../src/hardware/hardware-event.service';

interface TokenPairResponse {
  accessToken: string;
}
interface IdResponse {
  id: string;
}
interface OpenResult {
  accepted: boolean;
  status: string;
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

describe('Hardware abstraction + Virtual Locker (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let hardwareGateway: HardwareGateway;
  let hardwareEventService: HardwareEventService;

  const suffix = Date.now();
  const superAdminEmail = `super-hw-${suffix}@nucleo.dev`;
  const superAdminPassword = 'super-secret-123';
  const adminPassword = 'admin-secret-123';
  const tenantASlug = `hw-tenant-a-${suffix}`;
  const tenantBSlug = `hw-tenant-b-${suffix}`;

  let tokenA: string;
  let tokenB: string;

  async function setupLockerWithCompartment(token: string, online: boolean) {
    const condRes = await request(app.getHttpServer())
      .post('/api/v1/condominiums')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: `Condomínio ${Math.random()}` })
      .expect(201);
    const condominiumId = (condRes.body as IdResponse).id;

    const unitRes = await request(app.getHttpServer())
      .post(`/api/v1/condominiums/${condominiumId}/units`)
      .set('Authorization', `Bearer ${token}`)
      .send({ identifier: `Apto ${Math.floor(Math.random() * 100000)}` })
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

    if (online) {
      await prisma.locker.update({
        where: { id: lockerId },
        data: { status: 'ONLINE' },
      });
    }

    const compartmentRes = await request(app.getHttpServer())
      .post(`/api/v1/lockers/${lockerId}/compartments`)
      .set('Authorization', `Bearer ${token}`)
      .send({ code: '01', size: 'M' })
      .expect(201);
    const compartmentId = (compartmentRes.body as IdResponse).id;

    return { lockerId, compartmentId, residentId };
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
    hardwareGateway = app.get(HARDWARE_GATEWAY);
    hardwareEventService = app.get(HardwareEventService);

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
    // Ver comentário equivalente em pickup.e2e-spec.ts: dá tempo dos ciclos
    // de porta fire-and-forget terminarem antes de fechar o Prisma.
    await new Promise((resolve) => setTimeout(resolve, 800));
    await app.close();
  });

  it('ciclo completo: abre -> DOOR_OPENED (compartimento OPEN) -> DOOR_CLOSED', async () => {
    const { compartmentId } = await setupLockerWithCompartment(tokenA, true);

    const openRes = await request(app.getHttpServer())
      .post(`/api/v1/compartments/${compartmentId}/open`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(201);
    const result = openRes.body as OpenResult;
    expect(result.accepted).toBe(true);
    expect(result.status).toBe('SENT');

    await waitFor(async () => {
      const compartment = await prisma.compartment.findUniqueOrThrow({
        where: { id: compartmentId },
      });
      return compartment.status === 'OPEN';
    });

    const doorOpened = await prisma.hardwareEvent.findFirst({
      where: { compartmentId, type: 'DOOR_OPENED' },
    });
    expect(doorOpened).not.toBeNull();
    expect(doorOpened!.processedAt).not.toBeNull();

    await waitFor(async () => {
      const closed = await prisma.hardwareEvent.findFirst({
        where: { compartmentId, type: 'DOOR_CLOSED' },
      });
      return closed !== null;
    });

    const command = await prisma.hardwareCommand.findFirst({
      where: { compartmentId },
    });
    expect(command!.status).toBe('SENT');

    // Sem entrega ativa nesse compartimento: fechar a porta libera de volta
    // pra AVAILABLE (ex: abertura manual pra manutenção).
    await waitFor(async () => {
      const compartment = await prisma.compartment.findUniqueOrThrow({
        where: { id: compartmentId },
      });
      return compartment.status === 'AVAILABLE';
    });
  });

  it('compartimento com entrega ativa não é liberado ao fechar a porta', async () => {
    const { residentId, compartmentId } = await setupLockerWithCompartment(
      tokenA,
      true,
    );

    const deliveryRes = await request(app.getHttpServer())
      .post('/api/v1/deliveries')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ residentId, size: 'M' })
      .expect(201);
    const delivery = deliveryRes.body as {
      status: string;
      compartmentId: string;
    };
    expect(delivery.status).toBe('ALLOCATED');
    expect(delivery.compartmentId).toBe(compartmentId);

    await request(app.getHttpServer())
      .post(`/api/v1/compartments/${compartmentId}/open`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(201);

    await waitFor(async () => {
      const closed = await prisma.hardwareEvent.findFirst({
        where: { compartmentId, type: 'DOOR_CLOSED' },
      });
      return closed !== null;
    });
    // Dá tempo do side-effect processar antes de checar o estado final.
    await new Promise((resolve) => setTimeout(resolve, 100));

    const compartment = await prisma.compartment.findUniqueOrThrow({
      where: { id: compartmentId },
    });
    expect(compartment.status).not.toBe('AVAILABLE');
  });

  it('locker OFFLINE: comando é rejeitado mas fica registrado para auditoria', async () => {
    const { compartmentId } = await setupLockerWithCompartment(tokenA, false);

    const res = await request(app.getHttpServer())
      .post(`/api/v1/compartments/${compartmentId}/open`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(201);
    const result = res.body as OpenResult;
    expect(result.accepted).toBe(false);
    expect(result.reason).toBe('LOCKER_OFFLINE');

    const command = await prisma.hardwareCommand.findFirst({
      where: { compartmentId },
    });
    expect(command).not.toBeNull();
    expect(command!.status).toBe('FAILED');

    // Nenhum evento de porta deve ter sido gerado.
    const events = await prisma.hardwareEvent.findMany({
      where: { compartmentId },
    });
    expect(events).toHaveLength(0);
  });

  it('idempotência de comando: mesmo commandId nunca duplica nem reagenda o ciclo', async () => {
    const { lockerId, compartmentId } = await setupLockerWithCompartment(
      tokenA,
      true,
    );
    const locker = await prisma.locker.findUniqueOrThrow({
      where: { id: lockerId },
    });
    const commandId = randomUUID();

    const [first, second] = await Promise.all([
      hardwareGateway.openCompartment({
        tenantId: locker.tenantId,
        lockerId,
        compartmentId,
        commandId,
      }),
      hardwareGateway.openCompartment({
        tenantId: locker.tenantId,
        lockerId,
        compartmentId,
        commandId,
      }),
    ]);

    expect(first.status).toBe('SENT');
    expect(second.status).toBe('SENT');

    const commands = await prisma.hardwareCommand.findMany({
      where: { commandId },
    });
    expect(commands).toHaveLength(1);

    await waitFor(async () => {
      const opened = await prisma.hardwareEvent.findMany({
        where: { compartmentId, type: 'DOOR_OPENED' },
      });
      return opened.length === 1;
    });
    // Espera um pouco mais e confirma que continua em 1 (não duplicou o ciclo).
    await new Promise((resolve) => setTimeout(resolve, 200));
    const openedEvents = await prisma.hardwareEvent.findMany({
      where: { compartmentId, type: 'DOOR_OPENED' },
    });
    expect(openedEvents).toHaveLength(1);
  });

  it('idempotência de evento: reingerir o mesmo eventId não reprocessa efeitos colaterais', async () => {
    const { lockerId, compartmentId } = await setupLockerWithCompartment(
      tokenA,
      true,
    );
    const eventId = randomUUID();

    const first = await hardwareEventService.ingest({
      eventId,
      lockerId,
      compartmentId,
      type: 'DOOR_OPENED',
    });
    const second = await hardwareEventService.ingest({
      eventId,
      lockerId,
      compartmentId,
      type: 'DOOR_OPENED',
    });

    expect(first.id).toBe(second.id);

    const events = await prisma.hardwareEvent.findMany({ where: { eventId } });
    expect(events).toHaveLength(1);
  });

  it('isolamento: tenant B não consegue abrir compartimento do tenant A', async () => {
    const { compartmentId } = await setupLockerWithCompartment(tokenA, true);

    await request(app.getHttpServer())
      .post(`/api/v1/compartments/${compartmentId}/open`)
      .set('Authorization', `Bearer ${tokenB}`)
      .expect(404);
  });
});
