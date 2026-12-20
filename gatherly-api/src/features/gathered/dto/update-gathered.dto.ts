import { Transform, Type } from 'class-transformer';

import {
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';

import { GatheredColumnDto } from './gathered-column.dto.js';

export class UpdateGatheredDto {
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MaxLength(1000)
  description?: string;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique((column: GatheredColumnDto | null) => column?.key, {
    message: 'Column keys must be unique within the collection.',
  })
  @ValidateNested({ each: true })
  @Type(() => GatheredColumnDto)
  columns?: GatheredColumnDto[];
}
