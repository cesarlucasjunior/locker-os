import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { createHmac } from 'node:crypto';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { PrismaService } from '../src/common/prisma/prisma.service';

const WEBHOOK_PATH = '/api/v1/webhooks/meta-whatsapp';
const APP_SECRET = 'test-meta-app-secret';
const VERIFY_TOKEN = 'test-verify-token';

function sign(body: string): string {
  return (
    'sha256=' + createHmac('sha256', APP_SECRET).update(body).digest('hex')
  );
}

function payloadFor(messageId: string, from: string, text: string) {
  return {
    entry: [
      {
        changes: [
          {
            value: {
              messages: [{ id: messageId, from, text: { body: text } }],
            },
          },
        ],
      },
    ],
  };
}

describe('Webhook WhatsApp (Meta) (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  beforeAll(async () => {
    process.env.META_WHATSAPP_APP_SECRET = APP_SECRET;
    process.env.META_WHATSAPP_VERIFY_TOKEN = VERIFY_TOKEN;

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication({ rawBody: true });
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
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET responde o challenge quando o verify_token bate', async () => {
    await request(app.getHttpServer())
      .get(WEBHOOK_PATH)
      .query({
        'hub.mode': 'subscribe',
        'hub.verify_token': VERIFY_TOKEN,
        'hub.challenge': '123456',
      })
      .expect(200)
      .expect('123456');
  });

  it('GET rejeita verify_token errado', async () => {
    await request(app.getHttpServer())
      .get(WEBHOOK_PATH)
      .query({
        'hub.mode': 'subscribe',
        'hub.verify_token': 'errado',
        'hub.challenge': '123456',
      })
      .expect(403);
  });

  it('POST com assinatura válida persiste o evento', async () => {
    const messageId = `wamid-${Date.now()}`;
    const body = payloadFor(messageId, '5511999998888', 'oi');
    const raw = JSON.stringify(body);

    await request(app.getHttpServer())
      .post(WEBHOOK_PATH)
      .set('X-Hub-Signature-256', sign(raw))
      .set('Content-Type', 'application/json')
      .send(raw)
      .expect(200);

    const event = await prisma.whatsappInboundEvent.findUnique({
      where: { providerEventId: messageId },
    });
    expect(event).not.toBeNull();
    expect(event!.fromPhone).toBe('5511999998888');
  });

  it('POST rejeita assinatura forjada', async () => {
    const body = payloadFor(
      `wamid-forged-${Date.now()}`,
      '5511999998888',
      'oi',
    );
    const raw = JSON.stringify(body);

    await request(app.getHttpServer())
      .post(WEBHOOK_PATH)
      .set('X-Hub-Signature-256', 'sha256=assinaturaforjada')
      .set('Content-Type', 'application/json')
      .send(raw)
      .expect(403);
  });

  it('reenvio do mesmo message id não duplica o evento', async () => {
    const messageId = `wamid-dup-${Date.now()}`;
    const body = payloadFor(messageId, '5511999997777', 'oi de novo');
    const raw = JSON.stringify(body);

    await request(app.getHttpServer())
      .post(WEBHOOK_PATH)
      .set('X-Hub-Signature-256', sign(raw))
      .set('Content-Type', 'application/json')
      .send(raw)
      .expect(200);
    await request(app.getHttpServer())
      .post(WEBHOOK_PATH)
      .set('X-Hub-Signature-256', sign(raw))
      .set('Content-Type', 'application/json')
      .send(raw)
      .expect(200);

    const events = await prisma.whatsappInboundEvent.findMany({
      where: { providerEventId: messageId },
    });
    expect(events).toHaveLength(1);
  });
});
