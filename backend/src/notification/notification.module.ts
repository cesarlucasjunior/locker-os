import { Module } from '@nestjs/common';
import { WHATSAPP_GATEWAY } from './whatsapp-gateway.interface';
import { FakeWhatsAppGateway } from './fake-whatsapp.gateway';
import { NotificationService } from './notification.service';
import { NotificationEventListenerService } from './notification-event-listener.service';

@Module({
  providers: [
    FakeWhatsAppGateway,
    { provide: WHATSAPP_GATEWAY, useExisting: FakeWhatsAppGateway },
    NotificationService,
    NotificationEventListenerService,
  ],
  exports: [WHATSAPP_GATEWAY, NotificationService],
})
export class NotificationModule {}
