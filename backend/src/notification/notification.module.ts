import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { WHATSAPP_GATEWAY } from './whatsapp-gateway.interface';
import { FakeWhatsAppGateway } from './fake-whatsapp.gateway';
import { TwilioWhatsAppGateway } from './twilio-whatsapp.gateway';
import { MetaWhatsAppGateway } from './meta-whatsapp.gateway';
import { NotificationService } from './notification.service';
import { NotificationEventListenerService } from './notification-event-listener.service';
import { WhatsAppWebhookController } from './whatsapp-webhook.controller';
import { MetaWhatsAppWebhookController } from './meta-whatsapp-webhook.controller';

@Module({
  controllers: [WhatsAppWebhookController, MetaWhatsAppWebhookController],
  providers: [
    FakeWhatsAppGateway,
    TwilioWhatsAppGateway,
    MetaWhatsAppGateway,
    {
      provide: WHATSAPP_GATEWAY,
      // WHATSAPP_PROVIDER=twilio|meta liga o envio real correspondente;
      // qualquer outro valor (ou ausente) mantém o Fake — padrão seguro
      // pra dev/CI/staging.
      useFactory: (
        config: ConfigService,
        fake: FakeWhatsAppGateway,
        twilio: TwilioWhatsAppGateway,
        meta: MetaWhatsAppGateway,
      ) => {
        switch (config.get('WHATSAPP_PROVIDER')) {
          case 'twilio':
            return twilio;
          case 'meta':
            return meta;
          default:
            return fake;
        }
      },
      inject: [
        ConfigService,
        FakeWhatsAppGateway,
        TwilioWhatsAppGateway,
        MetaWhatsAppGateway,
      ],
    },
    NotificationService,
    NotificationEventListenerService,
  ],
  exports: [WHATSAPP_GATEWAY, NotificationService],
})
export class NotificationModule {}
