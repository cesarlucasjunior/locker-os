import { ConfigService } from '@nestjs/config';

export function buildPickupUrl(
  config: ConfigService,
  rawToken: string,
): string {
  const base = config.get<string>('PICKUP_BASE_URL') ?? 'http://localhost:3000';
  return `${base.replace(/\/$/, '')}/pickup/${rawToken}`;
}
