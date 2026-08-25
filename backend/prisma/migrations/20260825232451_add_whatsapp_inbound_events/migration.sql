-- CreateTable
CREATE TABLE "whatsapp_inbound_events" (
    "id" TEXT NOT NULL,
    "provider_event_id" TEXT NOT NULL,
    "from_phone" TEXT NOT NULL,
    "body" TEXT,
    "received_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "whatsapp_inbound_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "whatsapp_inbound_events_provider_event_id_key" ON "whatsapp_inbound_events"("provider_event_id");
