-- CreateEnum
CREATE TYPE "HardwareCommandType" AS ENUM ('OPEN_COMPARTMENT');

-- CreateEnum
CREATE TYPE "HardwareCommandStatus" AS ENUM ('SENT', 'FAILED');

-- CreateEnum
CREATE TYPE "HardwareEventType" AS ENUM ('DOOR_OPENED', 'DOOR_CLOSED', 'ONLINE', 'OFFLINE');

-- CreateTable
CREATE TABLE "hardware_commands" (
    "id" TEXT NOT NULL,
    "command_id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "locker_id" TEXT NOT NULL,
    "compartment_id" TEXT NOT NULL,
    "type" "HardwareCommandType" NOT NULL DEFAULT 'OPEN_COMPARTMENT',
    "status" "HardwareCommandStatus" NOT NULL,
    "reason" TEXT,
    "issued_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "hardware_commands_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hardware_events" (
    "id" TEXT NOT NULL,
    "event_id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "locker_id" TEXT NOT NULL,
    "compartment_id" TEXT,
    "type" "HardwareEventType" NOT NULL,
    "payload" JSONB,
    "received_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processed_at" TIMESTAMP(3),

    CONSTRAINT "hardware_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "hardware_commands_command_id_key" ON "hardware_commands"("command_id");

-- CreateIndex
CREATE UNIQUE INDEX "hardware_events_event_id_key" ON "hardware_events"("event_id");

-- AddForeignKey
ALTER TABLE "hardware_commands" ADD CONSTRAINT "hardware_commands_locker_id_fkey" FOREIGN KEY ("locker_id") REFERENCES "lockers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hardware_commands" ADD CONSTRAINT "hardware_commands_compartment_id_fkey" FOREIGN KEY ("compartment_id") REFERENCES "compartments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hardware_events" ADD CONSTRAINT "hardware_events_locker_id_fkey" FOREIGN KEY ("locker_id") REFERENCES "lockers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hardware_events" ADD CONSTRAINT "hardware_events_compartment_id_fkey" FOREIGN KEY ("compartment_id") REFERENCES "compartments"("id") ON DELETE SET NULL ON UPDATE CASCADE;
