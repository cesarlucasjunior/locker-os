import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { WHATSAPP_GATEWAY } from './whatsapp-gateway.interface';
import { FakeWhatsAppGateway } from './fake-whatsapp.gateway';
import { TwilioWhatsAppGateway } from './twilio-whatsapp.gateway';
import { NotificationService } from './notification.service';
import { NotificationEventListenerService } from './notification-event-listener.service';
import { WhatsAppWebhookController } from './whatsapp-webhook.controller';

@Module({
  controllers: [WhatsAppWebhookController],
  providers: [
    FakeWhatsAppGateway,
    TwilioWhatsAppGateway,
    {
      provide: WHATSAPP_GATEWAY,
      // WHATSAPP_PROVIDER=twilio liga o envio real; qualquer outro valor
      // (ou ausente) mantém o Fake — é o padrão seguro pra dev/CI/staging.
      useFactory: (
        config: ConfigService,
        fake: FakeWhatsAppGateway,
        real: TwilioWhatsAppGateway,
      ) => (config.get('WHATSAPP_PROVIDER') === 'twilio' ? real : fake),
      inject: [ConfigService, FakeWhatsAppGateway, TwilioWhatsAppGateway],
    },
    NotificationService,
    NotificationEventListenerService,
  ],
  exports: [WHATSAPP_GATEWAY, NotificationService],
})
export class NotificationModule {}
