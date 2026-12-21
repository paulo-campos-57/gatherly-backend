import type { Model } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GatheredColumnType } from '@/features/gathered/enums/column-type.enum.js';
import { GatheredRepository } from '@/features/gathered/repositories/gathered.repository.js';
import type { GatheredDocument } from '@/features/gathered/schemas/gathered.schema.js';

describe('GatheredRepository', () => {
  const owner = '2e7ac8a0-ec8c-4b6f-9623-f3c90f0e4f1f';
  const id = '665f1c2a9b1e8a3d4c5b6a70';
  const gathered = {
    _id: id,
    owner,
    name: 'Livros',
  } as unknown as GatheredDocument;

  const saveMock = vi.fn();
  const execMock = vi.fn();
  const sortMock = vi.fn();
  const findOneMock = vi.fn();
  const findMock = vi.fn();
  const findOneAndUpdateMock = vi.fn();
  const findOneAndDeleteMock = vi.fn();
  const gatheredModelMock = vi.fn(function (this: { save: typeof saveMock }) {
    this.save = saveMock;
  });

  const query = { sort: sortMock, exec: execMock };

  let repository: GatheredRepository;

  beforeEach(() => {
    vi.clearAllMocks();
    sortMock.mockReturnValue(query);
    findOneMock.mockReturnValue(query);
    findMock.mockReturnValue(query);
    findOneAndUpdateMock.mockReturnValue(query);
    findOneAndDeleteMock.mockReturnValue(query);

    const model = Object.assign(gatheredModelMock, {
      findOne: findOneMock,
      find: findMock,
      findOneAndUpdate: findOneAndUpdateMock,
      findOneAndDelete: findOneAndDeleteMock,
    }) as unknown as Model<GatheredDocument>;

    repository = new GatheredRepository(model);
  });

  it('cria e salva uma coleção', async () => {
    const data = {
      owner,
      name: 'Livros',
      columns: [
        {
          key: 'titulo',
          label: 'Título',
          type: GatheredColumnType.TEXT,
          required: true,
        },
      ],
    };
    saveMock.mockResolvedValue(gathered);

    await expect(repository.create(data)).resolves.toBe(gathered);

    expect(gatheredModelMock).toHaveBeenCalledWith(data);
    expect(saveMock).toHaveBeenCalledOnce();
  });

  describe('findByIdAndOwner', () => {
    it('busca a coleção pelo id restrita ao dono', async () => {
      execMock.mockResolvedValue(gathered);

      await expect(repository.findByIdAndOwner(id, owner)).resolves.toBe(
        gathered,
      );

      expect(findOneMock).toHaveBeenCalledWith({ _id: id, owner });
    });
  });

  it('lista as coleções do dono da mais recente para a mais antiga', async () => {
    const gathereds = [gathered];
    execMock.mockResolvedValue(gathereds);

    await expect(repository.findAllByOwner(owner)).resolves.toBe(gathereds);

    expect(findMock).toHaveBeenCalledWith({ owner });
    expect(sortMock).toHaveBeenCalledWith({ createdAt: -1 });
  });

  describe('update', () => {
    it('atualiza a coleção do dono com validadores e retorna o documento atualizado', async () => {
      const data = { name: 'Livros lidos', description: 'Lidos em 2026' };
      execMock.mockResolvedValue(gathered);

      await expect(repository.update(id, owner, data)).resolves.toBe(gathered);

      expect(findOneAndUpdateMock).toHaveBeenCalledWith(
        { _id: id, owner },
        { $set: data },
        { returnDocument: 'after', runValidators: true },
      );
    });
  });

  describe('delete', () => {
    it('remove a coleção do dono', async () => {
      execMock.mockResolvedValue(gathered);

      await expect(repository.delete(id, owner)).resolves.toBe(gathered);

      expect(findOneAndDeleteMock).toHaveBeenCalledWith({ _id: id, owner });
    });
  });
});
