import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import twilio from 'twilio';
import { AppModule } from './../src/app.module';
import { PrismaService } from '../src/common/prisma/prisma.service';

const WEBHOOK_PATH = '/api/v1/webhooks/whatsapp';
const HOST = 'example.com';
const AUTH_TOKEN = 'test-twilio-auth-token';

function signedRequest(
  app: INestApplication<App>,
  params: Record<string, string>,
) {
  const url = `http://${HOST}${WEBHOOK_PATH}`;
  const signature = twilio.getExpectedTwilioSignature(AUTH_TOKEN, url, params);
  return request(app.getHttpServer())
    .post(WEBHOOK_PATH)
    .set('Host', HOST)
    .set('X-Twilio-Signature', signature)
    .type('form')
    .send(params);
}

describe('Webhook WhatsApp (Twilio) (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  beforeAll(async () => {
    process.env.TWILIO_AUTH_TOKEN = AUTH_TOKEN;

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
  });

  afterAll(async () => {
    await app.close();
  });

  it('aceita webhook com assinatura válida e persiste o evento', async () => {
    const params = {
      MessageSid: `SM-valid-${Date.now()}`,
      From: 'whatsapp:+5511999998888',
      Body: 'join teste-locker',
    };

    await signedRequest(app, params).expect(201);

    const event = await prisma.whatsappInboundEvent.findUnique({
      where: { providerEventId: params.MessageSid },
    });
    expect(event).not.toBeNull();
    expect(event!.fromPhone).toBe(params.From);
  });

  it('rejeita webhook sem assinatura', async () => {
    await request(app.getHttpServer())
      .post(WEBHOOK_PATH)
      .set('Host', HOST)
      .type('form')
      .send({
        MessageSid: `SM-nosig-${Date.now()}`,
        From: 'whatsapp:+5511999998888',
      })
      .expect(403);
  });

  it('rejeita webhook com assinatura forjada', async () => {
    await request(app.getHttpServer())
      .post(WEBHOOK_PATH)
      .set('Host', HOST)
      .set('X-Twilio-Signature', 'assinatura-forjada-invalida')
      .type('form')
      .send({
        MessageSid: `SM-forged-${Date.now()}`,
        From: 'whatsapp:+5511999998888',
      })
      .expect(403);
  });

  it('reenvio do mesmo MessageSid (retry do Twilio) não duplica o evento', async () => {
    const params = {
      MessageSid: `SM-dup-${Date.now()}`,
      From: 'whatsapp:+5511999997777',
      Body: 'oi',
    };

    await signedRequest(app, params).expect(201);
    await signedRequest(app, params).expect(201);

    const events = await prisma.whatsappInboundEvent.findMany({
      where: { providerEventId: params.MessageSid },
    });
    expect(events).toHaveLength(1);
  });
});
