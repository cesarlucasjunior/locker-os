import { CompartmentSize } from '@prisma/client';

const SIZE_RANK: Record<CompartmentSize, number> = { S: 1, M: 2, L: 3 };

/** Tamanhos de compartimento capazes de acomodar um pacote do tamanho pedido. */
export function compatibleSizes(requested: CompartmentSize): CompartmentSize[] {
  const requestedRank = SIZE_RANK[requested];
  return (Object.keys(SIZE_RANK) as CompartmentSize[]).filter(
    (size) => SIZE_RANK[size] >= requestedRank,
  );
}
