import { IsMongoId } from 'class-validator';

export class GatheredParamsDto {
  @IsMongoId()
  gatheredId!: string;
}

export class GatheredItemParamsDto extends GatheredParamsDto {
  @IsMongoId()
  itemId!: string;
}
