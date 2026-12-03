import { Transform, Type } from 'class-transformer';

import {
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsNotEmpty,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';

import { GatheredColumnDto } from './gathered-column.dto.js';

export class CreateGatheredDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique((column: GatheredColumnDto | null) => column?.key, {
    message: 'Column keys must be unique within the collection.',
  })
  @ValidateNested({ each: true })
  @Type(() => GatheredColumnDto)
  columns!: GatheredColumnDto[];
}
