-- CreateEnum
CREATE TYPE "PickupAuthorizationStatus" AS ENUM ('AUTHORIZED', 'OPEN_COMMAND_SENT', 'DOOR_OPENED', 'COMPLETED', 'FAILED', 'EXPIRED', 'REVOKED');

-- CreateTable
CREATE TABLE "pickup_authorizations" (
    "id" TEXT NOT NULL,
    "delivery_id" TEXT NOT NULL,
    "pickup_token_id" TEXT NOT NULL,
    "status" "PickupAuthorizationStatus" NOT NULL DEFAULT 'AUTHORIZED',
    "command_id" TEXT,
    "failure_reason" TEXT,
    "authorized_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "door_opened_at" TIMESTAMP(3),
    "door_closed_at" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),

    CONSTRAINT "pickup_authorizations_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "deliveries" ADD CONSTRAINT "deliveries_condominium_id_fkey" FOREIGN KEY ("condominium_id") REFERENCES "condominiums"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pickup_authorizations" ADD CONSTRAINT "pickup_authorizations_delivery_id_fkey" FOREIGN KEY ("delivery_id") REFERENCES "deliveries"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pickup_authorizations" ADD CONSTRAINT "pickup_authorizations_pickup_token_id_fkey" FOREIGN KEY ("pickup_token_id") REFERENCES "pickup_tokens"("id") ON DELETE CASCADE ON UPDATE CASCADE;
