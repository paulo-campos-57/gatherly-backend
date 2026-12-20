import { IsObject } from 'class-validator';

export class GatheredItemDto {
  @IsObject()
  values!: { [key: string]: unknown };
}
