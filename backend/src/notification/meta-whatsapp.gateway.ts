import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  DeliveryAvailableInput,
  NotificationResult,
  PickupConfirmationInput,
  PickupErrorInput,
  PickupReminderInput,
  WhatsAppGateway,
} from './whatsapp-gateway.interface';

interface MetaSendResponse {
  messages?: { id: string }[];
  error?: { message?: string; code?: number; error_subcode?: number };
}

/**
 * Integração direta com a Meta Cloud API (WhatsApp Business Platform) — sem
 * BSP intermediário. Usa o número de teste gratuito da Meta (até 5 contatos,
 * sem verificação de negócio), que é o destino final do roadmap (Fase 15)
 * adiantado: evitou a instabilidade do Sandbox do Twilio pra números
 * internacionais (erro 63015 persistente mesmo com credenciais corretas).
 *
 * Mesma limitação de janela de 24h dos outros provedores de WhatsApp
 * Business: fora da janela desde a última mensagem do destinatário, só
 * aceita template pré-aprovado. Mandamos texto livre — funciona dentro da
 * janela.
 */
@Injectable()
export class MetaWhatsAppGateway implements WhatsAppGateway {
  private readonly logger = new Logger('MetaWhatsApp');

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
    const phoneNumberId = this.config.getOrThrow<string>(
      'META_WHATSAPP_PHONE_NUMBER_ID',
    );
    const accessToken = this.config.getOrThrow<string>(
      'META_WHATSAPP_ACCESS_TOKEN',
    );

    try {
      const res = await fetch(
        `https://graph.facebook.com/v23.0/${phoneNumberId}/messages`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            recipient_type: 'individual',
            // A Meta espera o número sem "+" e sem o prefixo "whatsapp:".
            to: phone.replace(/^\+/, ''),
            type: 'text',
            text: { body: lines.join('\n') },
          }),
        },
      );

      const data = (await res.json()) as MetaSendResponse;

      if (!res.ok || data.error) {
        const reason = data.error
          ? `META_ERROR_${data.error.code}_${data.error.error_subcode ?? 0}`
          : `META_HTTP_${res.status}`;
        this.logger.error(
          `Falha ao enviar WhatsApp (Meta) para ${phone}: ${data.error?.message ?? res.statusText}`,
        );
        return { accepted: false, reason };
      }

      return { accepted: true, providerMessageId: data.messages?.[0]?.id };
    } catch (error) {
      this.logger.error(
        `Erro de rede enviando WhatsApp (Meta) para ${phone}`,
        error,
      );
      return { accepted: false, reason: 'META_NETWORK_ERROR' };
    }
  }
}
