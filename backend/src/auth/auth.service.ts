import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../common/prisma/prisma.service';
import { comparePassword } from '../common/crypto/password.util';
import { generateOpaqueToken, hashToken } from '../common/crypto/token.util';
import { LoginDto } from './dto/login.dto';
import { AuthenticatedUser } from './authenticated-user';

const ACCESS_TOKEN_TTL = '15m';
const REFRESH_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 dias

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async login(dto: LoginDto): Promise<TokenPair> {
    const user = dto.tenantSlug
      ? await this.findTenantUser(dto.tenantSlug, dto.email)
      : await this.findSuperAdmin(dto.email);

    if (!user || !user.isActive) {
      throw new UnauthorizedException('Credenciais inválidas.');
    }

    const passwordMatches = await comparePassword(
      dto.password,
      user.passwordHash,
    );
    if (!passwordMatches) {
      throw new UnauthorizedException('Credenciais inválidas.');
    }

    return this.issueTokenPair(user.id, user.tenantId, user.role);
  }

  async refresh(rawToken: string): Promise<TokenPair> {
    const tokenHash = hashToken(rawToken);
    const existing = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
    });

    if (!existing) {
      throw new UnauthorizedException('Refresh token inválido.');
    }

    if (existing.revokedAt) {
      // Token já usado/revogado sendo reapresentado: trata como possível roubo e
      // revoga toda a cadeia de refresh tokens do usuário.
      await this.prisma.refreshToken.updateMany({
        where: { userId: existing.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException('Refresh token inválido.');
    }

    if (existing.expiresAt < new Date()) {
      throw new UnauthorizedException('Refresh token expirado.');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: existing.userId },
    });
    if (!user || !user.isActive) {
      throw new UnauthorizedException('Usuário inválido.');
    }

    const pair = await this.issueTokenPair(user.id, user.tenantId, user.role);

    await this.prisma.refreshToken.update({
      where: { id: existing.id },
      data: { revokedAt: new Date(), replacedBy: hashToken(pair.refreshToken) },
    });

    return pair;
  }

  async logout(rawToken: string): Promise<void> {
    const tokenHash = hashToken(rawToken);
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  private async issueTokenPair(
    userId: string,
    tenantId: string | null,
    role: AuthenticatedUser['role'],
  ): Promise<TokenPair> {
    const accessToken = await this.jwt.signAsync(
      { sub: userId, tenantId, role },
      { expiresIn: ACCESS_TOKEN_TTL },
    );

    const refreshToken = generateOpaqueToken();
    await this.prisma.refreshToken.create({
      data: {
        userId,
        tokenHash: hashToken(refreshToken),
        expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
      },
    });

    return { accessToken, refreshToken };
  }

  private findTenantUser(tenantSlug: string, email: string) {
    return this.prisma.user.findFirst({
      where: { email, tenant: { slug: tenantSlug } },
    });
  }

  private findSuperAdmin(email: string) {
    return this.prisma.user.findFirst({
      where: { email, tenantId: null, role: 'SUPER_ADMIN' },
    });
  }
}
