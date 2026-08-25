import { IsIn } from 'class-validator';

export class SetLockerStatusDto {
  @IsIn(['ONLINE', 'OFFLINE'])
  status!: 'ONLINE' | 'OFFLINE';
}
