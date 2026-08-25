import { Injectable } from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import { generateOpaqueToken, hashToken } from '../common/crypto/token.util';

const DEFAULT_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 dias

export interface IssuedPickupToken {
  token: string;
  expiresAt: Date;
}

@Injectable()
export class PickupTokenService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Gera um novo pickup token para a entrega, revogando qualquer token ainda
   * ativo (uma entrega tem no máximo um token válido por vez). O token bruto
   * só existe neste retorno — só o hash é persistido.
   */
  async generateForDelivery(
    deliveryId: string,
    ttlMs = DEFAULT_TTL_MS,
  ): Promise<IssuedPickupToken> {
    await this.revokeForDelivery(deliveryId);

    const token = generateOpaqueToken();
    const expiresAt = new Date(Date.now() + ttlMs);

    await this.prisma.pickupToken.create({
      data: { deliveryId, tokenHash: hashToken(token), expiresAt },
    });

    return { token, expiresAt };
  }

  async revokeForDelivery(deliveryId: string): Promise<void> {
    await this.prisma.pickupToken.updateMany({
      where: { deliveryId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  /**
   * Valida um token bruto (não o hash): existe, não foi revogado, não
   * expirou. Devolve null pra qualquer caso inválido — quem chama deve
   * responder de forma genérica, sem diferenciar o motivo (evita
   * enumeração).
   */
  async validate(rawToken: string) {
    const token = await this.prisma.pickupToken.findUnique({
      where: { tokenHash: hashToken(rawToken) },
    });
    if (!token || token.revokedAt || token.expiresAt < new Date()) {
      return null;
    }
    return token;
  }
}
