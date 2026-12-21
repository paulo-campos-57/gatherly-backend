import type { Model } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GatheredItemRepository } from '@/features/gathered/repositories/gathered-item.repository.js';
import type { GatheredItemDocument } from '@/features/gathered/schemas/gathered-item.schema.js';

describe('GatheredItemRepository', () => {
  const id = '665f1c2a9b1e8a3d4c5b6a71';
  const gatheredId = '665f1c2a9b1e8a3d4c5b6a70';
  const values = { titulo: 'Duna', lido: true, paginas: 412 };
  const item = {
    _id: id,
    gathered: gatheredId,
  } as unknown as GatheredItemDocument;

  const saveMock = vi.fn();
  const execMock = vi.fn();
  const sortMock = vi.fn();
  const limitMock = vi.fn();
  const findOneMock = vi.fn();
  const findMock = vi.fn();
  const countDocumentsMock = vi.fn();
  const findOneAndUpdateMock = vi.fn();
  const findOneAndDeleteMock = vi.fn();
  const deleteManyMock = vi.fn();
  const updateManyMock = vi.fn();
  const itemModelMock = vi.fn(function (this: { save: typeof saveMock }) {
    this.save = saveMock;
  });

  const query = { sort: sortMock, limit: limitMock, exec: execMock };

  let repository: GatheredItemRepository;

  beforeEach(() => {
    vi.clearAllMocks();
    for (const mock of [
      sortMock,
      limitMock,
      findOneMock,
      findMock,
      countDocumentsMock,
      findOneAndUpdateMock,
      findOneAndDeleteMock,
      deleteManyMock,
      updateManyMock,
    ])
      mock.mockReturnValue(query);

    const model = Object.assign(itemModelMock, {
      findOne: findOneMock,
      find: findMock,
      countDocuments: countDocumentsMock,
      findOneAndUpdate: findOneAndUpdateMock,
      findOneAndDelete: findOneAndDeleteMock,
      deleteMany: deleteManyMock,
      updateMany: updateManyMock,
    }) as unknown as Model<GatheredItemDocument>;

    repository = new GatheredItemRepository(model);
  });

  it('cria e salva um item na coleção', async () => {
    saveMock.mockResolvedValue(item);

    await expect(repository.create(gatheredId, values)).resolves.toBe(item);

    expect(itemModelMock).toHaveBeenCalledWith({
      gathered: gatheredId,
      values,
    });
    expect(saveMock).toHaveBeenCalledOnce();
  });

  describe('findByIdAndGathered', () => {
    it('busca o item pelo id restrito à coleção', async () => {
      execMock.mockResolvedValue(item);

      await expect(
        repository.findByIdAndGathered(id, gatheredId),
      ).resolves.toBe(item);

      expect(findOneMock).toHaveBeenCalledWith({
        _id: id,
        gathered: gatheredId,
      });
    });
  });

  describe('findPageByGathered', () => {
    it('retorna a primeira página do mais recente para o mais antigo', async () => {
      const items = [item];
      execMock.mockResolvedValue(items);

      await expect(
        repository.findPageByGathered(gatheredId, { limit: 20 }),
      ).resolves.toBe(items);

      expect(findMock).toHaveBeenCalledWith({ gathered: gatheredId });
      expect(sortMock).toHaveBeenCalledWith({ createdAt: -1, _id: -1 });
      expect(limitMock).toHaveBeenCalledWith(20);
    });

    it('retorna os itens após o cursor informado', async () => {
      const after = { createdAt: new Date('2026-12-01T10:00:00Z'), id };
      execMock.mockResolvedValue([]);

      await repository.findPageByGathered(gatheredId, { limit: 20, after });

      expect(findMock).toHaveBeenCalledWith({
        gathered: gatheredId,
        $or: [
          { createdAt: { $lt: after.createdAt } },
          { createdAt: after.createdAt, _id: { $lt: after.id } },
        ],
      });
    });
  });

  describe('countByGathered', () => {
    it('conta os itens da coleção', async () => {
      execMock.mockResolvedValue(3);

      await expect(repository.countByGathered(gatheredId)).resolves.toBe(3);

      expect(countDocumentsMock).toHaveBeenCalledWith({
        gathered: gatheredId,
      });
    });
  });

  describe('updateValues', () => {
    it('substitui os valores do item com validadores e retorna o documento atualizado', async () => {
      execMock.mockResolvedValue(item);

      await expect(
        repository.updateValues(id, gatheredId, values),
      ).resolves.toBe(item);

      expect(findOneAndUpdateMock).toHaveBeenCalledWith(
        { _id: id, gathered: gatheredId },
        { $set: { values } },
        { returnDocument: 'after', runValidators: true },
      );
    });
  });

  describe('delete', () => {
    it('remove o item da coleção', async () => {
      execMock.mockResolvedValue(item);

      await expect(repository.delete(id, gatheredId)).resolves.toBe(item);

      expect(findOneAndDeleteMock).toHaveBeenCalledWith({
        _id: id,
        gathered: gatheredId,
      });
    });
  });

  describe('deleteAllByGathered', () => {
    it('remove todos os itens da coleção e retorna a quantidade', async () => {
      execMock.mockResolvedValue({ deletedCount: 5 });

      await expect(repository.deleteAllByGathered(gatheredId)).resolves.toBe(5);

      expect(deleteManyMock).toHaveBeenCalledWith({ gathered: gatheredId });
    });
  });

  describe('removeColumnValues', () => {
    it('apaga o valor da coluna em todos os itens e retorna a quantidade alterada', async () => {
      execMock.mockResolvedValue({ modifiedCount: 4 });

      await expect(
        repository.removeColumnValues(gatheredId, 'paginas'),
      ).resolves.toBe(4);

      expect(updateManyMock).toHaveBeenCalledWith(
        { gathered: gatheredId },
        { $unset: { 'values.paginas': '' } },
      );
    });
  });
});
