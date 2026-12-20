import { Types } from 'mongoose';

import { GatheredColumnType } from '@/features/gathered/enums/column-type.enum.js';
import type {
  GatheredItemDocument,
  GatheredItemValue,
} from '@/features/gathered/schemas/gathered-item.schema.js';
import type { GatheredDocument } from '@/features/gathered/schemas/gathered.schema.js';

export const GATHERED_ID = '665f1c2a9b1e8a3d4c5b6a70';
export const GATHERED_ITEM_ID = '665f1c2a9b1e8a3d4c5b6a71';
export const GATHERED_OWNER = '2e7ac8a0-ec8c-4b6f-9623-f3c90f0e4f1f';

type GatheredFactoryOverrides = Partial<GatheredDocument>;

export function makeGathered(
  overrides: GatheredFactoryOverrides = {},
): GatheredDocument {
  const gathered = {
    _id: new Types.ObjectId(GATHERED_ID),
    owner: GATHERED_OWNER,
    name: 'Livros',
    description: 'Minha estante',
    columns: [
      {
        key: 'titulo',
        label: 'Título',
        type: GatheredColumnType.TEXT,
        required: true,
      },
      {
        key: 'paginas',
        label: 'Páginas',
        type: GatheredColumnType.NUMBER,
        required: false,
      },
      {
        key: 'lido',
        label: 'Lido',
        type: GatheredColumnType.BOOLEAN,
        required: false,
      },
      {
        key: 'lido_em',
        label: 'Lido em',
        type: GatheredColumnType.DATE,
        required: false,
      },
    ],
    createdAt: new Date('2026-12-01T00:00:00.000Z'),
    updatedAt: new Date('2026-12-01T00:00:00.000Z'),
    __v: 0,
  } as unknown as GatheredDocument;

  return { ...gathered, ...overrides } as GatheredDocument;
}

type GatheredItemFactoryOverrides = Omit<
  Partial<GatheredItemDocument>,
  'values'
> & {
  values?: Record<string, GatheredItemValue>;
};

export function makeGatheredItem({
  values = { titulo: 'Duna', paginas: 412 },
  ...overrides
}: GatheredItemFactoryOverrides = {}): GatheredItemDocument {
  const item = {
    _id: new Types.ObjectId(GATHERED_ITEM_ID),
    gathered: new Types.ObjectId(GATHERED_ID),
    values: new Map(Object.entries(values)),
    createdAt: new Date('2026-12-02T00:00:00.000Z'),
    updatedAt: new Date('2026-12-02T00:00:00.000Z'),
    __v: 0,
  } as unknown as GatheredItemDocument;

  return { ...item, ...overrides } as GatheredItemDocument;
}
