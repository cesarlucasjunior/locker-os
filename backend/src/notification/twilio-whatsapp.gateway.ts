import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import twilio, { Twilio } from 'twilio';
import {
  DeliveryAvailableInput,
  NotificationResult,
  PickupConfirmationInput,
  PickupErrorInput,
  PickupReminderInput,
  WhatsAppGateway,
} from './whatsapp-gateway.interface';

/**
 * Integração real via Twilio (WhatsApp Sandbox no piloto). Credenciais são
 * resolvidas só no primeiro envio (nunca no construtor) — assim o módulo
 * continua carregando normalmente em ambientes (dev, CI) onde TWILIO_* não
 * está configurado e o FakeWhatsAppGateway é quem está realmente em uso.
 *
 * Limitação real do Sandbox (não é bug nosso): fora da janela de 24h desde
 * a última mensagem do morador, o Twilio só aceita templates pré-aprovados,
 * e o Sandbox não permite template customizado. Por isso mandamos texto
 * livre — funciona dentro da janela de 24h; fora dela, a Twilio rejeita e o
 * envio fica FAILED (tratado normalmente pelo NotificationService, não
 * derruba o fluxo). Ao migrar pra API oficial da Meta (Fase 15), troca-se
 * por templates aprovados e esse limite desaparece.
 */
@Injectable()
export class TwilioWhatsAppGateway implements WhatsAppGateway {
  private readonly logger = new Logger('TwilioWhatsApp');
  private client: Twilio | null = null;

  constructor(private readonly config: ConfigService) {}

  sendDeliveryAvailableNotification(
    input: DeliveryAvailableInput,
  ): Promise<NotificationResult> {
    return this.send(input.residentPhone, [
      '📦 Sua encomenda chegou!',
      '',
      `Condomínio: ${input.condominiumName}`,
      `Compartimento: ${input.compartmentCode}`,
      '',
      'Sua encomenda está disponível para retirada.',
      '',
      `🔓 Retirar: ${input.pickupUrl}`,
    ]);
  }

  sendPickupReminder(input: PickupReminderInput): Promise<NotificationResult> {
    return this.send(input.residentPhone, [
      '⏰ Lembrete',
      '',
      'Sua encomenda ainda está no locker.',
      '',
      `🔓 Retirar: ${input.pickupUrl}`,
    ]);
  }

  sendPickupConfirmation(
    input: PickupConfirmationInput,
  ): Promise<NotificationResult> {
    return this.send(input.residentPhone, [
      '✅ Encomenda retirada com sucesso.',
      '',
      'Obrigado!',
    ]);
  }

  sendPickupError(input: PickupErrorInput): Promise<NotificationResult> {
    return this.send(input.residentPhone, [
      '⚠️ Não conseguimos abrir o locker neste momento.',
      '',
      'Nossa equipe foi acionada.',
    ]);
  }

  private async send(
    phone: string,
    lines: string[],
  ): Promise<NotificationResult> {
    try {
      const message = await this.getClient().messages.create({
        from: this.config.getOrThrow<string>('TWILIO_WHATSAPP_FROM'),
        to: `whatsapp:${phone}`,
        body: lines.join('\n'),
      });
      return { accepted: true, providerMessageId: message.sid };
    } catch (error) {
      this.logger.error(`Falha ao enviar WhatsApp para ${phone}`, error);
      return { accepted: false, reason: this.reasonFrom(error) };
    }
  }

  private getClient(): Twilio {
    if (!this.client) {
      this.client = twilio(
        this.config.getOrThrow<string>('TWILIO_ACCOUNT_SID'),
        this.config.getOrThrow<string>('TWILIO_AUTH_TOKEN'),
      );
    }
    return this.client;
  }

  private reasonFrom(error: unknown): string {
    if (error && typeof error === 'object' && 'code' in error) {
      return `TWILIO_ERROR_${String(error.code)}`;
    }
    return 'TWILIO_UNKNOWN_ERROR';
  }
}
