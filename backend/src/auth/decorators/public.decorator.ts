import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/** Marca uma rota como acessível sem autenticação (o guard global é deny-by-default). */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
