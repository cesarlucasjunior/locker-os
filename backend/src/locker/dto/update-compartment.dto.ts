import { PartialType } from '@nestjs/mapped-types';
import { CreateCompartmentDto } from './create-compartment.dto';

// status não é editável aqui de propósito: as transições de status do
// compartimento são controladas pelo fluxo de alocação/pickup (Fase 4/6),
// não por um PATCH genérico.
export class UpdateCompartmentDto extends PartialType(CreateCompartmentDto) {}
