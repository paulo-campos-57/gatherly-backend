import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsNotEmpty,
  IsString,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';

import { GatheredColumnType } from '../enums/column-type.enum.js';

export class GatheredColumnDto {
  @IsString()
  @Matches(/^[a-z][a-z0-9_]*$/, {
    message:
      'key must start with a lowercase letter and contain only lowercase letters, numbers, and underscores.',
  })
  key!: string;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  label!: string;

  /* v8 ignore start -- @preserve */
  @IsEnum(GatheredColumnType)
  type!: GatheredColumnType;
  /* v8 ignore stop -- @preserve */

  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsBoolean()
  required?: boolean;
}
