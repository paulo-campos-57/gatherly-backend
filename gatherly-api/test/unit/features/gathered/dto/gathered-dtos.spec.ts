import type { ArgumentMetadata } from '@nestjs/common';
import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { describe, expect, it } from 'vitest';

import { CreateGatheredDto } from '@/features/gathered/dto/create-gathered.dto.js';
import { FindGatheredItemsQueryDto } from '@/features/gathered/dto/find-gathered-items-query.dto.js';
import { GatheredItemDto } from '@/features/gathered/dto/gathered-item.dto.js';
import {
  GatheredItemParamsDto,
  GatheredParamsDto,
} from '@/features/gathered/dto/gathered-params.dto.js';
import { UpdateGatheredDto } from '@/features/gathered/dto/update-gathered.dto.js';
import { GatheredColumnType } from '@/features/gathered/enums/column-type.enum.js';

/** Mesma configuração do pipe global em `main.ts`. */
const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});

const validate = <T>(
  metatype: new () => T,
  type: ArgumentMetadata['type'],
  value: Record<string, unknown>,
): Promise<T> => pipe.transform(value, { type, metatype });

const messagesOf = async (promise: Promise<unknown>): Promise<string[]> => {
  const error: unknown = await promise.catch((err: unknown) => err);
  expect(error).toBeInstanceOf(BadRequestException);

  const response = (error as BadRequestException).getResponse() as {
    message: string[];
  };
  return response.message;
};

const gatheredId = '665f1c2a9b1e8a3d4c5b6a70';
const itemId = '665f1c2a9b1e8a3d4c5b6a71';

describe('GatheredParamsDto', () => {
  it('aceita um ObjectId válido', async () => {
    await expect(
      validate(GatheredParamsDto, 'param', { gatheredId }),
    ).resolves.toEqual({ gatheredId });
  });

  it('rejeita um id malformado', async () => {
    await expect(
      messagesOf(validate(GatheredParamsDto, 'param', { gatheredId: '123' })),
    ).resolves.toEqual(['gatheredId must be a mongodb id']);
  });
});

describe('GatheredItemParamsDto', () => {
  it('aceita os ids da coleção e do item', async () => {
    await expect(
      validate(GatheredItemParamsDto, 'param', { gatheredId, itemId }),
    ).resolves.toEqual({ gatheredId, itemId });
  });

  it('valida também o id herdado da coleção', async () => {
    await expect(
      messagesOf(
        validate(GatheredItemParamsDto, 'param', {
          gatheredId: 'x',
          itemId: 'y',
        }),
      ),
    ).resolves.toEqual([
      'itemId must be a mongodb id',
      'gatheredId must be a mongodb id',
    ]);
  });
});

describe('FindGatheredItemsQueryDto', () => {
  it('usa limite 20 e nenhum cursor por padrão', async () => {
    const query = await validate(FindGatheredItemsQueryDto, 'query', {});

    expect(query.limit).toBe(20);
    expect(query.afterId).toBeUndefined();
    expect(query.afterCreatedAt).toBeUndefined();
  });

  it('converte limite e cursor vindos da query string', async () => {
    const query = await validate(FindGatheredItemsQueryDto, 'query', {
      limit: '50',
      afterId: itemId,
      afterCreatedAt: '2026-12-01T10:00:00.000Z',
    });

    expect(query).toEqual({
      limit: 50,
      afterId: itemId,
      afterCreatedAt: new Date('2026-12-01T10:00:00.000Z'),
    });
  });

  it.each(['0', '101', '2.5', 'abc'])(
    'rejeita limite inválido (%s)',
    async (limit) => {
      await expect(
        validate(FindGatheredItemsQueryDto, 'query', { limit }),
      ).rejects.toBeInstanceOf(BadRequestException);
    },
  );

  it('exige afterCreatedAt quando afterId é informado', async () => {
    await expect(
      messagesOf(
        validate(FindGatheredItemsQueryDto, 'query', { afterId: itemId }),
      ),
    ).resolves.toEqual(['afterCreatedAt must be a Date instance']);
  });

  it('exige afterId quando afterCreatedAt é informado', async () => {
    await expect(
      messagesOf(
        validate(FindGatheredItemsQueryDto, 'query', {
          afterCreatedAt: '2026-12-01T10:00:00.000Z',
        }),
      ),
    ).resolves.toEqual(['afterId must be a mongodb id']);
  });

  it('rejeita cursor malformado', async () => {
    await expect(
      messagesOf(
        validate(FindGatheredItemsQueryDto, 'query', {
          afterId: 'x',
          afterCreatedAt: 'ontem',
        }),
      ),
    ).resolves.toEqual([
      'afterId must be a mongodb id',
      'afterCreatedAt must be a Date instance',
    ]);
  });
});

describe('CreateGatheredDto', () => {
  const column = {
    key: 'titulo',
    label: '  Título  ',
    type: GatheredColumnType.TEXT,
  };

  it('aceita uma coleção válida, removendo espaços de nome, descrição e label', async () => {
    const dto = await validate(CreateGatheredDto, 'body', {
      name: '  Livros  ',
      description: '  Minha estante  ',
      columns: [column],
    });

    expect(dto.name).toBe('Livros');
    expect(dto.description).toBe('Minha estante');
    expect(dto.columns[0].label).toBe('Título');
  });

  it('aceita uma coleção sem descrição', async () => {
    const dto = await validate(CreateGatheredDto, 'body', {
      name: 'Livros',
      columns: [column],
    });

    expect(dto.description).toBeUndefined();
  });

  it('rejeita nome e label que não sejam texto', async () => {
    await expect(
      messagesOf(
        validate(CreateGatheredDto, 'body', {
          name: 42,
          columns: [{ ...column, label: 42 }],
        }),
      ),
    ).resolves.toEqual([
      'name must be shorter than or equal to 100 characters',
      'name must be a string',
      'columns.0.label must be shorter than or equal to 100 characters',
      'columns.0.label must be a string',
    ]);
  });

  it('rejeita descrição longa demais ou que não seja texto', async () => {
    await expect(
      validate(CreateGatheredDto, 'body', {
        name: 'Livros',
        description: 'a'.repeat(1001),
        columns: [column],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    await expect(
      validate(CreateGatheredDto, 'body', {
        name: 'Livros',
        description: 42,
        columns: [column],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});

describe('UpdateGatheredDto', () => {
  it('aceita um corpo vazio, pois todos os campos são opcionais', async () => {
    await expect(validate(UpdateGatheredDto, 'body', {})).resolves.toEqual({});
  });

  it('remove espaços de nome e descrição e valida as colunas', async () => {
    const dto = await validate(UpdateGatheredDto, 'body', {
      name: '  Livros  ',
      description: '  Lidos  ',
      columns: [
        { key: 'titulo', label: '  Título  ', type: GatheredColumnType.TEXT },
      ],
    });

    expect(dto.name).toBe('Livros');
    expect(dto.description).toBe('Lidos');
    expect(dto.columns?.[0].label).toBe('Título');
  });

  it('rejeita nome em branco e campos que não sejam texto', async () => {
    await expect(
      messagesOf(
        validate(UpdateGatheredDto, 'body', { name: '   ', description: 42 }),
      ),
    ).resolves.toEqual([
      'name should not be empty',
      'description must be shorter than or equal to 1000 characters',
      'description must be a string',
    ]);

    await expect(
      validate(UpdateGatheredDto, 'body', { name: 42 }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejeita lista de colunas vazia, com keys repetidas ou com item nulo', async () => {
    const column = {
      key: 'titulo',
      label: 'Título',
      type: GatheredColumnType.TEXT,
    };

    for (const columns of [[], [column, column], [null]])
      await expect(
        validate(UpdateGatheredDto, 'body', { columns }),
      ).rejects.toBeInstanceOf(BadRequestException);
  });
});

describe('GatheredItemDto', () => {
  it('aceita um objeto de valores sem validar as colunas, que ficam a cargo do service', async () => {
    const values = { titulo: 'Duna', paginas: 412, qualquer: true };

    await expect(
      validate(GatheredItemDto, 'body', { values }),
    ).resolves.toEqual({ values });
  });

  it.each([
    ['ausente', {}],
    ['nulo', { values: null }],
    ['lista', { values: ['Duna'] }],
    ['texto', { values: 'Duna' }],
  ])('rejeita values %s', async (_label, body) => {
    await expect(
      messagesOf(validate(GatheredItemDto, 'body', body)),
    ).resolves.toEqual(['values must be an object']);
  });
});
