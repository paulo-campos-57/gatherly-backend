import { Type } from 'class-transformer';
import {
  IsDate,
  IsInt,
  IsMongoId,
  IsOptional,
  Max,
  Min,
  ValidateIf,
} from 'class-validator';

type CursorFields = Pick<
  FindGatheredItemsQueryDto,
  'afterId' | 'afterCreatedAt'
>;

const hasCursor = ({ afterId, afterCreatedAt }: CursorFields) =>
  afterId !== undefined || afterCreatedAt !== undefined;

export class FindGatheredItemsQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 20;

  @ValidateIf(hasCursor)
  @IsMongoId()
  afterId?: string;

  @ValidateIf(hasCursor)
  @Type(() => Date)
  @IsDate()
  afterCreatedAt?: Date;
}
