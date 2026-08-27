import {
  Controller,
  ForbiddenException,
  Get,
  Post,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, timingSafeEqual } from 'node:crypto';
import type { Request, Response } from 'express';
import { PrismaService } from '../common/prisma/prisma.service';
import { isUniqueConstraintError } from '../common/prisma/prisma-errors.util';
import { Public } from '../auth/decorators/public.decorator';

interface MetaMessageStatus {
  id: string;
  status: 'sent' | 'delivered' | 'read' | 'failed';
  errors?: { code: number; title: string; message?: string }[];
}
interface MetaWebhookEntry {
  changes?: {
    value?: {
      messages?: { id: string; from: string; text?: { body: string } }[];
      statuses?: MetaMessageStatus[];
    };
  }[];
}
interface MetaWebhookPayload {
  entry?: MetaWebhookEntry[];
}

/**
 * Webhook da Meta Cloud API. Duas responsabilidades bem diferentes:
 *
 * GET  — handshake de verificação que a Meta faz uma vez, ao salvar a URL do
 *        webhook no painel (hub.mode/hub.verify_token/hub.challenge).
 * POST — eventos de fato (mensagem recebida). Assinado com
 *        X-Hub-Signature-256 (HMAC-SHA256 do corpo bruto com o App Secret) —
 *        sem validar isso, qualquer um poderia forjar um evento.
 */
@Controller('webhooks/meta-whatsapp')
export class MetaWhatsAppWebhookController {
  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  @Public()
  @Get()
  verify(
    @Query('hub.mode') mode: string,
    @Query('hub.verify_token') token: string,
    @Query('hub.challenge') challenge: string,
    @Res() res: Response,
  ): void {
    const expected = this.config.getOrThrow<string>(
      'META_WHATSAPP_VERIFY_TOKEN',
    );
    if (mode === 'subscribe' && token === expected) {
      res.status(200).send(challenge);
      return;
    }
    throw new ForbiddenException('Verificação do webhook falhou.');
  }

  @Public()
  @Post()
  async handleInbound(
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    const signature = req.headers['x-hub-signature-256'];
    const rawBody = (req as Request & { rawBody?: Buffer }).rawBody;

    if (
      typeof signature !== 'string' ||
      !rawBody ||
      !this.isValidSignature(signature, rawBody)
    ) {
      throw new ForbiddenException('Assinatura da Meta inválida.');
    }

    const payload = req.body as MetaWebhookPayload;
    const values =
      payload.entry?.flatMap(
        (entry) => entry.changes?.map((c) => c.value) ?? [],
      ) ?? [];

    for (const value of values) {
      for (const message of value?.messages ?? []) {
        try {
          await this.prisma.whatsappInboundEvent.create({
            data: {
              providerEventId: message.id,
              fromPhone: message.from,
              body: message.text?.body,
            },
          });
        } catch (error) {
          if (!isUniqueConstraintError(error)) throw error;
          // Reenvio do mesmo id (retry da Meta) — já processado, ignora.
        }
      }

      // Atualização de status de entrega (sent/delivered/read/failed) de uma
      // mensagem que a própria Núcleo mandou. Sem isso, um envio que a API
      // aceitou (retorno 2xx) mas o WhatsApp não conseguiu entregar ficava
      // com status SENT pra sempre, sem nenhum sinal do que aconteceu.
      for (const status of value?.statuses ?? []) {
        if (status.status !== 'failed') continue;
        const error = status.errors?.[0];
        await this.prisma.notification
          .updateMany({
            where: { providerMessageId: status.id },
            data: {
              status: 'FAILED',
              failureReason: error
                ? `META_ERROR_${error.code}_${error.title}`
                : 'META_DELIVERY_FAILED',
            },
          })
          .catch(() => undefined);
      }
    }

    res.status(200).send('EVENT_RECEIVED');
  }

  private isValidSignature(header: string, rawBody: Buffer): boolean {
    const appSecret = this.config.getOrThrow<string>(
      'META_WHATSAPP_APP_SECRET',
    );
    const expected =
      'sha256=' + createHmac('sha256', appSecret).update(rawBody).digest('hex');

    const expectedBuf = Buffer.from(expected);
    const receivedBuf = Buffer.from(header);
    if (expectedBuf.length !== receivedBuf.length) return false;
    return timingSafeEqual(expectedBuf, receivedBuf);
  }
}
