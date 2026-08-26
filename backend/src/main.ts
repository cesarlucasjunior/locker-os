import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { ValidationPipe } from '@nestjs/common';
import helmet from 'helmet';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    // rawBody: precisamos do corpo bruto pra validar a assinatura
    // X-Hub-Signature-256 dos webhooks da Meta (o JSON reserializado não
    // bate byte a byte com o que foi assinado).
    rawBody: true,
  });

  app.use(helmet());
  // Necessário atrás do proxy do Cloud Run: sem isso req.protocol sempre
  // reporta "http", o que quebra a validação de assinatura do Twilio.
  app.set('trust proxy', 1);
  app.setGlobalPrefix('api/v1', { exclude: ['health'] });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.enableCors({
    origin: process.env.CORS_ORIGIN?.split(',') ?? 'http://localhost:3000',
    credentials: true,
  });

  await app.listen(process.env.PORT ?? 3001);
}
void bootstrap();
