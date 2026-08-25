import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  DeliveryAvailableInput,
  NotificationResult,
  PickupConfirmationInput,
  PickupErrorInput,
  PickupReminderInput,
  WhatsAppGateway,
} from './whatsapp-gateway.interface';

/**
 * Não envia nada de verdade — só registra no log o que seria enviado.
 * Permite validar o ciclo entrega -> notificação -> retirada sem depender
 * da aprovação de template da Meta. Trocar pela integração real acontece só
 * na injeção de dependência (WHATSAPP_GATEWAY), sem tocar em quem chama.
 */
@Injectable()
export class FakeWhatsAppGateway implements WhatsAppGateway {
  private readonly logger = new Logger('FakeWhatsApp');

  sendDeliveryAvailableNotification(
    input: DeliveryAvailableInput,
  ): Promise<NotificationResult> {
    this.log(input.residentPhone, [
      '📦 Sua encomenda chegou!',
      '',
      `Condomínio: ${input.condominiumName}`,
      `Compartimento: ${input.compartmentCode}`,
      '',
      'Sua encomenda está disponível para retirada.',
      '',
      `[ 🔓 RETIRAR ENCOMENDA ] ${input.pickupUrl}`,
    ]);
    return Promise.resolve({ accepted: true, providerMessageId: randomUUID() });
  }

  sendPickupReminder(input: PickupReminderInput): Promise<NotificationResult> {
    this.log(input.residentPhone, [
      '⏰ Lembrete',
      '',
      'Sua encomenda ainda está no locker.',
      '',
      `[ 🔓 RETIRAR ENCOMENDA ] ${input.pickupUrl}`,
    ]);
    return Promise.resolve({ accepted: true, providerMessageId: randomUUID() });
  }

  sendPickupConfirmation(
    input: PickupConfirmationInput,
  ): Promise<NotificationResult> {
    this.log(input.residentPhone, [
      '✅ Encomenda retirada com sucesso.',
      '',
      'Obrigado!',
    ]);
    return Promise.resolve({ accepted: true, providerMessageId: randomUUID() });
  }

  sendPickupError(input: PickupErrorInput): Promise<NotificationResult> {
    this.log(input.residentPhone, [
      '⚠️ Não conseguimos abrir o locker neste momento.',
      '',
      'Nossa equipe foi acionada.',
    ]);
    return Promise.resolve({ accepted: true, providerMessageId: randomUUID() });
  }

  private log(phone: string, lines: string[]): void {
    this.logger.log(`-> ${phone}\n${lines.join('\n')}`);
  }
}
