import { Mongoose, Types } from 'mongoose';
import { describe, expect, it } from 'vitest';

import { GatheredColumnType } from '@/features/gathered/enums/column-type.enum.js';
import {
  GatheredItem,
  GatheredItemSchema,
} from '@/features/gathered/schemas/gathered-item.schema.js';
import {
  Gathered,
  GatheredSchema,
} from '@/features/gathered/schemas/gathered.schema.js';

const mongoose = new Mongoose();
const GatheredModel = mongoose.model(Gathered.name, GatheredSchema);
const GatheredItemModel = mongoose.model(GatheredItem.name, GatheredItemSchema);

const makeColumn = (key: string) => ({
  key,
  label: `  Coluna ${key}  `,
  type: GatheredColumnType.TEXT,
});

const makeGathered = (overrides: Record<string, unknown> = {}) =>
  new GatheredModel({
    owner: '2e7ac8a0-ec8c-4b6f-9623-f3c90f0e4f1f',
    name: '  Livros  ',
    columns: [makeColumn('titulo')],
    ...overrides,
  });

describe('GatheredSchema', () => {
  it('aceita uma coleção válida, aplicando trims e valores padrão', () => {
    const gathered = makeGathered();

    expect(gathered.validateSync()).toBeUndefined();
    expect(gathered.name).toBe('Livros');
    expect(gathered.description).toBe('');
    expect(gathered.columns[0].label).toBe('Coluna titulo');
    expect(gathered.columns[0].required).toBe(false);
  });

  it('rejeita uma coleção sem colunas', () => {
    const error = makeGathered({ columns: [] }).validateSync();

    expect(error?.errors.columns?.message).toBe(
      'A collection must have at least one column.',
    );
  });

  it('rejeita colunas com keys repetidas', () => {
    const error = makeGathered({
      columns: [makeColumn('titulo'), makeColumn('titulo')],
    }).validateSync();

    expect(error?.errors.columns?.message).toBe(
      'Column keys must be unique within the collection.',
    );
  });

  it('rejeita coluna com key fora do padrão ou tipo desconhecido', () => {
    const error = makeGathered({
      columns: [{ key: 'Título', label: 'Título', type: 'imagem' }],
    }).validateSync();

    expect(error?.errors['columns.0.key']).toBeDefined();
    expect(error?.errors['columns.0.type']).toBeDefined();
  });

  it('exige dono e nome', () => {
    const error = makeGathered({
      owner: undefined,
      name: undefined,
    }).validateSync();

    expect(error?.errors.owner).toBeDefined();
    expect(error?.errors.name).toBeDefined();
  });
});

describe('GatheredItemSchema', () => {
  it('inicia com valores vazios por padrão', () => {
    const item = new GatheredItemModel({ gathered: new Types.ObjectId() });

    expect(item.validateSync()).toBeUndefined();
    expect(item.values.size).toBe(0);
  });

  it('armazena valores de tipos variados por key de coluna', () => {
    const date = new Date('2026-12-03T00:00:00Z');
    const item = new GatheredItemModel({
      gathered: new Types.ObjectId(),
      values: { titulo: 'Duna', paginas: 412, lido: true, lidoEm: date },
    });

    expect(item.values.get('titulo')).toBe('Duna');
    expect(item.values.get('paginas')).toBe(412);
    expect(item.values.get('lido')).toBe(true);
    expect(item.values.get('lidoEm')).toEqual(date);
  });

  it('exige a coleção', () => {
    const error = new GatheredItemModel({}).validateSync();

    expect(error?.errors.gathered).toBeDefined();
  });
});
