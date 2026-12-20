import {
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { TestingModule } from '@nestjs/testing';
import { Test } from '@nestjs/testing';
import { Types } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GatheredColumnType } from '@/features/gathered/enums/column-type.enum.js';
import { GatheredItemRepository } from '@/features/gathered/repositories/gathered-item.repository.js';
import { GatheredRepository } from '@/features/gathered/repositories/gathered.repository.js';
import { GatheredService } from '@/features/gathered/services/gathered.service.js';
import {
  GATHERED_ID,
  GATHERED_ITEM_ID,
  GATHERED_OWNER,
  makeGathered,
  makeGatheredItem,
} from '@test/factories/gathered.factory.js';

const notFound = (message: string) => new NotFoundException(message);

const unprocessable = async (promise: Promise<unknown>): Promise<string[]> => {
  const error: unknown = await promise.catch((err: unknown) => err);
  expect(error).toBeInstanceOf(UnprocessableEntityException);

  const response = (error as UnprocessableEntityException).getResponse() as {
    message: string[];
  };
  return response.message;
};

describe('GatheredService', () => {
  let service: GatheredService;

  const gatheredRepositoryMock = {
    create: vi.fn(),
    findByIdAndOwner: vi.fn(),
    findAllByOwner: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  };

  const gatheredItemRepositoryMock = {
    create: vi.fn(),
    findByIdAndGathered: vi.fn(),
    findPageByGathered: vi.fn(),
    updateValues: vi.fn(),
    delete: vi.fn(),
    deleteAllByGathered: vi.fn(),
    removeColumnValues: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    vi.resetAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GatheredService,
        { provide: GatheredRepository, useValue: gatheredRepositoryMock },
        {
          provide: GatheredItemRepository,
          useValue: gatheredItemRepositoryMock,
        },
      ],
    }).compile();

    service = module.get<GatheredService>(GatheredService);
  });

  describe('create', () => {
    it('deve criar a coleção do dono, com required falso por padrão, e retornar sem dados internos', async () => {
      const gathered = makeGathered();
      gatheredRepositoryMock.create.mockResolvedValue(gathered);

      const result = await service.create(GATHERED_OWNER, {
        name: 'Livros',
        description: 'Minha estante',
        columns: [
          { key: 'titulo', label: 'Título', type: GatheredColumnType.TEXT },
          {
            key: 'lido',
            label: 'Lido',
            type: GatheredColumnType.BOOLEAN,
            required: true,
          },
        ],
      });

      expect(gatheredRepositoryMock.create).toHaveBeenCalledWith({
        owner: GATHERED_OWNER,
        name: 'Livros',
        description: 'Minha estante',
        columns: [
          {
            key: 'titulo',
            label: 'Título',
            type: GatheredColumnType.TEXT,
            required: false,
          },
          {
            key: 'lido',
            label: 'Lido',
            type: GatheredColumnType.BOOLEAN,
            required: true,
          },
        ],
      });

      expect(result).toEqual({
        id: GATHERED_ID,
        name: gathered.name,
        description: gathered.description,
        columns: gathered.columns,
        createdAt: gathered.createdAt,
        updatedAt: gathered.updatedAt,
      });
      expect(result).not.toHaveProperty('owner');
      expect(result).not.toHaveProperty('_id');
    });
  });

  describe('findAll', () => {
    it('deve listar as coleções do dono', async () => {
      gatheredRepositoryMock.findAllByOwner.mockResolvedValue([makeGathered()]);

      const result = await service.findAll(GATHERED_OWNER);

      expect(gatheredRepositoryMock.findAllByOwner).toHaveBeenCalledWith(
        GATHERED_OWNER,
      );
      expect(result).toHaveLength(1);
      expect(result[0].id).toBe(GATHERED_ID);
    });
  });

  describe('findOne', () => {
    it('deve retornar a coleção do dono', async () => {
      gatheredRepositoryMock.findByIdAndOwner.mockResolvedValue(makeGathered());

      const result = await service.findOne(GATHERED_OWNER, GATHERED_ID);

      expect(gatheredRepositoryMock.findByIdAndOwner).toHaveBeenCalledWith(
        GATHERED_ID,
        GATHERED_OWNER,
      );
      expect(result.id).toBe(GATHERED_ID);
    });

    it('deve lançar NotFoundException quando a coleção não existe ou é de outro usuário', async () => {
      gatheredRepositoryMock.findByIdAndOwner.mockResolvedValue(null);

      await expect(
        service.findOne(GATHERED_OWNER, GATHERED_ID),
      ).rejects.toThrow(notFound('Coleção não encontrada'));
    });
  });

  describe('update', () => {
    beforeEach(() => {
      gatheredRepositoryMock.findByIdAndOwner.mockResolvedValue(makeGathered());
      gatheredRepositoryMock.update.mockImplementation(
        (_id: string, _owner: string, data: object) =>
          Promise.resolve(makeGathered(data)),
      );
    });

    it('deve atualizar apenas os campos informados, sem mexer nos itens', async () => {
      const result = await service.update(GATHERED_OWNER, GATHERED_ID, {
        name: 'Livros lidos',
        description: '',
      });

      expect(gatheredRepositoryMock.update).toHaveBeenCalledWith(
        GATHERED_ID,
        GATHERED_OWNER,
        { name: 'Livros lidos', description: '' },
      );
      expect(
        gatheredItemRepositoryMock.removeColumnValues,
      ).not.toHaveBeenCalled();
      expect(result.name).toBe('Livros lidos');
    });

    it('deve substituir as colunas e apagar dos itens os valores das colunas removidas', async () => {
      const columns = [
        { key: 'titulo', label: 'Nome', type: GatheredColumnType.TEXT },
        { key: 'autor', label: 'Autor', type: GatheredColumnType.TEXT },
      ];

      await service.update(GATHERED_OWNER, GATHERED_ID, { columns });

      expect(gatheredRepositoryMock.update).toHaveBeenCalledWith(
        GATHERED_ID,
        GATHERED_OWNER,
        {
          columns: columns.map((column) => ({ ...column, required: false })),
        },
      );
      expect(gatheredItemRepositoryMock.removeColumnValues.mock.calls).toEqual([
        [GATHERED_ID, 'paginas'],
        [GATHERED_ID, 'lido'],
        [GATHERED_ID, 'lido_em'],
      ]);
    });

    it('deve rejeitar a alteração do tipo de uma coluna existente', async () => {
      await expect(
        unprocessable(
          service.update(GATHERED_OWNER, GATHERED_ID, {
            columns: [
              { key: 'titulo', label: 'Título', type: GatheredColumnType.TEXT },
              {
                key: 'paginas',
                label: 'Páginas',
                type: GatheredColumnType.TEXT,
              },
            ],
          }),
        ),
      ).resolves.toEqual([
        'O tipo da coluna "paginas" não pode ser alterado; remova a coluna e crie uma nova',
      ]);

      expect(gatheredRepositoryMock.update).not.toHaveBeenCalled();
      expect(
        gatheredItemRepositoryMock.removeColumnValues,
      ).not.toHaveBeenCalled();
    });

    it('deve lançar NotFoundException quando a coleção não existe', async () => {
      gatheredRepositoryMock.findByIdAndOwner.mockResolvedValue(null);

      await expect(
        service.update(GATHERED_OWNER, GATHERED_ID, { name: 'Livros' }),
      ).rejects.toThrow(notFound('Coleção não encontrada'));

      expect(gatheredRepositoryMock.update).not.toHaveBeenCalled();
    });

    it('deve lançar NotFoundException e não apagar valores quando a coleção some durante a atualização', async () => {
      gatheredRepositoryMock.update.mockResolvedValue(null);

      await expect(
        service.update(GATHERED_OWNER, GATHERED_ID, {
          columns: [
            { key: 'titulo', label: 'Título', type: GatheredColumnType.TEXT },
          ],
        }),
      ).rejects.toThrow(notFound('Coleção não encontrada'));

      expect(
        gatheredItemRepositoryMock.removeColumnValues,
      ).not.toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it('deve remover a coleção e todos os seus itens', async () => {
      gatheredRepositoryMock.delete.mockResolvedValue(makeGathered());

      await expect(
        service.remove(GATHERED_OWNER, GATHERED_ID),
      ).resolves.toBeUndefined();

      expect(gatheredRepositoryMock.delete).toHaveBeenCalledWith(
        GATHERED_ID,
        GATHERED_OWNER,
      );
      expect(
        gatheredItemRepositoryMock.deleteAllByGathered,
      ).toHaveBeenCalledWith(GATHERED_ID);
    });

    it('deve lançar NotFoundException e não apagar itens quando a coleção não existe', async () => {
      gatheredRepositoryMock.delete.mockResolvedValue(null);

      await expect(service.remove(GATHERED_OWNER, GATHERED_ID)).rejects.toThrow(
        notFound('Coleção não encontrada'),
      );

      expect(
        gatheredItemRepositoryMock.deleteAllByGathered,
      ).not.toHaveBeenCalled();
    });
  });

  describe('createItem', () => {
    beforeEach(() => {
      gatheredRepositoryMock.findByIdAndOwner.mockResolvedValue(makeGathered());
      gatheredItemRepositoryMock.create.mockImplementation(
        (_gatheredId: string, values: Record<string, never>) =>
          Promise.resolve(makeGatheredItem({ values })),
      );
    });

    it('deve converter os valores de acordo com as colunas e ignorar opcionais vazios', async () => {
      const result = await service.createItem(GATHERED_OWNER, GATHERED_ID, {
        values: {
          titulo: '  Duna  ',
          paginas: 412,
          lido: false,
          lido_em: '2026-11-30',
        },
      });

      const expectedValues = {
        titulo: 'Duna',
        paginas: 412,
        lido: false,
        lido_em: new Date('2026-11-30'),
      };

      expect(gatheredItemRepositoryMock.create).toHaveBeenCalledWith(
        GATHERED_ID,
        expectedValues,
      );
      expect(result).toEqual({
        id: GATHERED_ITEM_ID,
        values: expectedValues,
        createdAt: new Date('2026-12-02T00:00:00.000Z'),
        updatedAt: new Date('2026-12-02T00:00:00.000Z'),
      });
    });

    it('não deve armazenar colunas opcionais vazias, nulas ou ausentes', async () => {
      await service.createItem(GATHERED_OWNER, GATHERED_ID, {
        values: { titulo: 'Duna', paginas: null, lido_em: '   ' },
      });

      expect(gatheredItemRepositoryMock.create).toHaveBeenCalledWith(
        GATHERED_ID,
        { titulo: 'Duna' },
      );
    });

    it.each([
      ['ausente', {}],
      ['nula', { titulo: null }],
      ['em branco', { titulo: '   ' }],
    ])('deve exigir coluna obrigatória %s', async (_label, values) => {
      await expect(
        unprocessable(
          service.createItem(GATHERED_OWNER, GATHERED_ID, { values }),
        ),
      ).resolves.toEqual(['A coluna "titulo" é obrigatória']);

      expect(gatheredItemRepositoryMock.create).not.toHaveBeenCalled();
    });

    it('deve rejeitar colunas que não existem na coleção', async () => {
      await expect(
        unprocessable(
          service.createItem(GATHERED_OWNER, GATHERED_ID, {
            values: { titulo: 'Duna', autor: 'Frank Herbert' },
          }),
        ),
      ).resolves.toEqual(['A coluna "autor" não existe nesta coleção']);
    });

    it.each([
      ['text', { titulo: 42 }, 'titulo'],
      ['number', { titulo: 'Duna', paginas: '412' }, 'paginas'],
      ['number', { titulo: 'Duna', paginas: Infinity }, 'paginas'],
      ['boolean', { titulo: 'Duna', lido: 'true' }, 'lido'],
      ['date', { titulo: 'Duna', lido_em: 1764460800000 }, 'lido_em'],
      ['date', { titulo: 'Duna', lido_em: '2026-02-30' }, 'lido_em'],
      ['date', { titulo: 'Duna', lido_em: 'ontem' }, 'lido_em'],
    ])(
      'deve rejeitar valor que não é do tipo %s (%o)',
      async (type, values, key) => {
        await expect(
          unprocessable(
            service.createItem(GATHERED_OWNER, GATHERED_ID, { values }),
          ),
        ).resolves.toEqual([`A coluna "${key}" deve ser do tipo ${type}`]);
      },
    );

    it('deve reunir todos os erros de validação em uma única resposta', async () => {
      await expect(
        unprocessable(
          service.createItem(GATHERED_OWNER, GATHERED_ID, {
            values: { extra: 1, paginas: 'muitas' },
          }),
        ),
      ).resolves.toEqual([
        'A coluna "extra" não existe nesta coleção',
        'A coluna "titulo" é obrigatória',
        'A coluna "paginas" deve ser do tipo number',
      ]);
    });

    it('deve lançar NotFoundException quando a coleção não existe', async () => {
      gatheredRepositoryMock.findByIdAndOwner.mockResolvedValue(null);

      await expect(
        service.createItem(GATHERED_OWNER, GATHERED_ID, {
          values: { titulo: 'Duna' },
        }),
      ).rejects.toThrow(notFound('Coleção não encontrada'));

      expect(gatheredItemRepositoryMock.create).not.toHaveBeenCalled();
    });
  });

  describe('findItems', () => {
    const makeItems = (count: number) =>
      Array.from({ length: count }, (_, index) =>
        makeGatheredItem({
          _id: new Types.ObjectId(),
          createdAt: new Date(Date.UTC(2026, 11, 10 - index)),
        }),
      );

    beforeEach(() => {
      gatheredRepositoryMock.findByIdAndOwner.mockResolvedValue(makeGathered());
    });

    it('deve buscar um item a mais para saber se há próxima página', async () => {
      gatheredItemRepositoryMock.findPageByGathered.mockResolvedValue(
        makeItems(2),
      );

      const result = await service.findItems(GATHERED_OWNER, GATHERED_ID, {
        limit: 20,
      });

      expect(
        gatheredItemRepositoryMock.findPageByGathered,
      ).toHaveBeenCalledWith(GATHERED_ID, { limit: 21, after: undefined });
      expect(result.items).toHaveLength(2);
      expect(result.nextCursor).toBeNull();
    });

    it('deve repassar o cursor e retornar o cursor da próxima página', async () => {
      const items = makeItems(3);
      const afterCreatedAt = new Date('2026-12-11T00:00:00.000Z');
      gatheredItemRepositoryMock.findPageByGathered.mockResolvedValue(items);

      const result = await service.findItems(GATHERED_OWNER, GATHERED_ID, {
        limit: 2,
        afterId: GATHERED_ITEM_ID,
        afterCreatedAt,
      });

      expect(
        gatheredItemRepositoryMock.findPageByGathered,
      ).toHaveBeenCalledWith(GATHERED_ID, {
        limit: 3,
        after: { id: GATHERED_ITEM_ID, createdAt: afterCreatedAt },
      });
      expect(result.items.map(({ id }) => id)).toEqual([
        items[0]._id.toString(),
        items[1]._id.toString(),
      ]);
      expect(result.nextCursor).toEqual({
        afterId: items[1]._id.toString(),
        afterCreatedAt: items[1].createdAt,
      });
    });

    it('deve ignorar um cursor incompleto', async () => {
      gatheredItemRepositoryMock.findPageByGathered.mockResolvedValue([]);

      await service.findItems(GATHERED_OWNER, GATHERED_ID, {
        limit: 20,
        afterId: GATHERED_ITEM_ID,
      });

      expect(
        gatheredItemRepositoryMock.findPageByGathered,
      ).toHaveBeenCalledWith(GATHERED_ID, { limit: 21, after: undefined });
    });

    it('deve lançar NotFoundException quando a coleção não existe', async () => {
      gatheredRepositoryMock.findByIdAndOwner.mockResolvedValue(null);

      await expect(
        service.findItems(GATHERED_OWNER, GATHERED_ID, { limit: 20 }),
      ).rejects.toThrow(notFound('Coleção não encontrada'));

      expect(
        gatheredItemRepositoryMock.findPageByGathered,
      ).not.toHaveBeenCalled();
    });
  });

  describe('findItem', () => {
    beforeEach(() => {
      gatheredRepositoryMock.findByIdAndOwner.mockResolvedValue(makeGathered());
    });

    it('deve retornar o item da coleção', async () => {
      gatheredItemRepositoryMock.findByIdAndGathered.mockResolvedValue(
        makeGatheredItem(),
      );

      const result = await service.findItem(
        GATHERED_OWNER,
        GATHERED_ID,
        GATHERED_ITEM_ID,
      );

      expect(
        gatheredItemRepositoryMock.findByIdAndGathered,
      ).toHaveBeenCalledWith(GATHERED_ITEM_ID, GATHERED_ID);
      expect(result.values).toEqual({ titulo: 'Duna', paginas: 412 });
    });

    it('deve lançar NotFoundException quando o item não existe', async () => {
      gatheredItemRepositoryMock.findByIdAndGathered.mockResolvedValue(null);

      await expect(
        service.findItem(GATHERED_OWNER, GATHERED_ID, GATHERED_ITEM_ID),
      ).rejects.toThrow(notFound('Item não encontrado'));
    });

    it('deve lançar NotFoundException quando a coleção não é do usuário', async () => {
      gatheredRepositoryMock.findByIdAndOwner.mockResolvedValue(null);

      await expect(
        service.findItem(GATHERED_OWNER, GATHERED_ID, GATHERED_ITEM_ID),
      ).rejects.toThrow(notFound('Coleção não encontrada'));

      expect(
        gatheredItemRepositoryMock.findByIdAndGathered,
      ).not.toHaveBeenCalled();
    });
  });

  describe('updateItem', () => {
    beforeEach(() => {
      gatheredRepositoryMock.findByIdAndOwner.mockResolvedValue(makeGathered());
    });

    it('deve validar e substituir os valores do item', async () => {
      gatheredItemRepositoryMock.updateValues.mockResolvedValue(
        makeGatheredItem({ values: { titulo: 'Duna', lido: true } }),
      );

      const result = await service.updateItem(
        GATHERED_OWNER,
        GATHERED_ID,
        GATHERED_ITEM_ID,
        { values: { titulo: 'Duna', lido: true } },
      );

      expect(gatheredItemRepositoryMock.updateValues).toHaveBeenCalledWith(
        GATHERED_ITEM_ID,
        GATHERED_ID,
        { titulo: 'Duna', lido: true },
      );
      expect(result.values).toEqual({ titulo: 'Duna', lido: true });
    });

    it('deve rejeitar valores inválidos sem atualizar', async () => {
      await expect(
        unprocessable(
          service.updateItem(GATHERED_OWNER, GATHERED_ID, GATHERED_ITEM_ID, {
            values: {},
          }),
        ),
      ).resolves.toEqual(['A coluna "titulo" é obrigatória']);

      expect(gatheredItemRepositoryMock.updateValues).not.toHaveBeenCalled();
    });

    it('deve lançar NotFoundException quando o item não existe', async () => {
      gatheredItemRepositoryMock.updateValues.mockResolvedValue(null);

      await expect(
        service.updateItem(GATHERED_OWNER, GATHERED_ID, GATHERED_ITEM_ID, {
          values: { titulo: 'Duna' },
        }),
      ).rejects.toThrow(notFound('Item não encontrado'));
    });
  });

  describe('removeItem', () => {
    beforeEach(() => {
      gatheredRepositoryMock.findByIdAndOwner.mockResolvedValue(makeGathered());
    });

    it('deve remover o item da coleção', async () => {
      gatheredItemRepositoryMock.delete.mockResolvedValue(makeGatheredItem());

      await expect(
        service.removeItem(GATHERED_OWNER, GATHERED_ID, GATHERED_ITEM_ID),
      ).resolves.toBeUndefined();

      expect(gatheredItemRepositoryMock.delete).toHaveBeenCalledWith(
        GATHERED_ITEM_ID,
        GATHERED_ID,
      );
    });

    it('deve lançar NotFoundException quando o item não existe', async () => {
      gatheredItemRepositoryMock.delete.mockResolvedValue(null);

      await expect(
        service.removeItem(GATHERED_OWNER, GATHERED_ID, GATHERED_ITEM_ID),
      ).rejects.toThrow(notFound('Item não encontrado'));
    });
  });
});
