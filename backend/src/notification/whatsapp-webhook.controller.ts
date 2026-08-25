import { Controller, ForbiddenException, Post, Req, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import twilio from 'twilio';
import { PrismaService } from '../common/prisma/prisma.service';
import { isUniqueConstraintError } from '../common/prisma/prisma-errors.util';
import { Public } from '../auth/decorators/public.decorator';

const EMPTY_TWIML =
  '<?xml version="1.0" encoding="UTF-8"?><Response></Response>';

/**
 * Endpoint que o Twilio chama quando o morador manda mensagem pro número do
 * WhatsApp (ex: "join <sandbox>"). Não reage ao conteúdo ainda — só persiste
 * de forma idempotente (MessageSid como chave) e audita. É o ponto onde uma
 * futura automação (ex: opt-out) se pluga sem mexer no resto do sistema.
 *
 * Segurança: cada requisição precisa vir assinada pelo Twilio
 * (`X-Twilio-Signature`, validado com o Auth Token) — sem isso qualquer um
 * poderia forjar um evento de WhatsApp pra Núcleo.
 */
@Controller('webhooks')
export class WhatsAppWebhookController {
  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  @Public()
  @Post('whatsapp')
  async handleInbound(
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    const signature = req.headers['x-twilio-signature'];
    const params = req.body as Record<string, string>;
    const url = `${req.protocol}://${req.get('host')}${req.originalUrl}`;

    const valid =
      typeof signature === 'string' &&
      twilio.validateRequest(
        this.config.getOrThrow<string>('TWILIO_AUTH_TOKEN'),
        signature,
        url,
        params,
      );

    if (!valid) {
      throw new ForbiddenException('Assinatura do Twilio inválida.');
    }

    const messageSid = params.MessageSid;
    if (messageSid) {
      try {
        await this.prisma.whatsappInboundEvent.create({
          data: {
            providerEventId: messageSid,
            fromPhone: params.From ?? 'unknown',
            body: params.Body,
          },
        });
      } catch (error) {
        if (!isUniqueConstraintError(error)) throw error;
        // MessageSid repetido: Twilio reenviando o mesmo webhook (retry) —
        // já processado, ignora silenciosamente (idempotência).
      }
    }

    res.set('Content-Type', 'text/xml').send(EMPTY_TWIML);
  }
}
