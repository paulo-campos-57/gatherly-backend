import {
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { isISO8601 } from 'class-validator';

import type { CreateGatheredDto } from '../dto/create-gathered.dto.js';
import type { FindGatheredItemsQueryDto } from '../dto/find-gathered-items-query.dto.js';
import type { GatheredColumnDto } from '../dto/gathered-column.dto.js';
import type { GatheredItemDto } from '../dto/gathered-item.dto.js';
import type { UpdateGatheredDto } from '../dto/update-gathered.dto.js';

import { GatheredColumnType } from '../enums/column-type.enum.js';

import { GatheredItemRepository } from '../repositories/gathered-item.repository.js';
import type { GatheredItemValues } from '../repositories/gathered-item.repository.js';
import { GatheredRepository } from '../repositories/gathered.repository.js';
import type { UpdateGatheredData } from '../repositories/gathered.repository.js';
import type { GatheredColumn } from '../schemas/gathered-column.schema.js';

import type {
  GatheredItemDocument,
  GatheredItemValue,
} from '../schemas/gathered-item.schema.js';

import type { GatheredDocument } from '../schemas/gathered.schema.js';

/* v8 ignore start -- @preserve */
@Injectable()
export class GatheredService {
  constructor(
    private readonly gatheredRepository: GatheredRepository,
    private readonly gatheredItemRepository: GatheredItemRepository,
  ) {}
  /* v8 ignore stop -- @preserve */

  //#region private methods
  private toResponse(gathered: GatheredDocument) {
    return {
      id: gathered._id.toString(),
      name: gathered.name,
      description: gathered.description,
      columns: gathered.columns.map(({ key, label, type, required }) => ({
        key,
        label,
        type,
        required,
      })),
      createdAt: gathered.createdAt,
      updatedAt: gathered.updatedAt,
    };
  }

  private toItemResponse(item: GatheredItemDocument) {
    return {
      id: item._id.toString(),
      values: Object.fromEntries(item.values),
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
    };
  }

  private async findOwnedGathered(
    owner: string,
    gatheredId: string,
  ): Promise<GatheredDocument> {
    const gathered = await this.gatheredRepository.findByIdAndOwner(
      gatheredId,
      owner,
    );

    if (!gathered) throw new NotFoundException('Coleção não encontrada');

    return gathered;
  }

  private toColumns(columns: GatheredColumnDto[]): GatheredColumn[] {
    return columns.map(({ key, label, type, required }) => ({
      key,
      label,
      type,
      required: required ?? false,
    }));
  }

  private ensureColumnTypesUnchanged(
    current: GatheredColumn[],
    next: GatheredColumn[],
  ): void {
    const currentTypes = new Map(current.map(({ key, type }) => [key, type]));

    const errors = next
      .filter(
        ({ key, type }) =>
          currentTypes.has(key) && currentTypes.get(key) !== type,
      )
      .map(
        ({ key }) =>
          `O tipo da coluna "${key}" não pode ser alterado; remova a coluna e crie uma nova`,
      );

    if (errors.length > 0) throw new UnprocessableEntityException(errors);
  }

  private isEmptyValue(value: unknown): boolean {
    const empty =
      value === undefined ||
      value === null ||
      (typeof value === 'string' && value.trim() === '');

    return empty;
  }

  private parseValue(
    type: GatheredColumnType,
    value: unknown,
  ): GatheredItemValue | undefined {
    switch (type) {
      case GatheredColumnType.TEXT:
        return typeof value === 'string' ? value.trim() : undefined;

      case GatheredColumnType.NUMBER:
        return typeof value === 'number' && Number.isFinite(value)
          ? value
          : undefined;

      case GatheredColumnType.BOOLEAN:
        return typeof value === 'boolean' ? value : undefined;

      case GatheredColumnType.DATE:
        return typeof value === 'string' && isISO8601(value, { strict: true })
          ? new Date(value)
          : undefined;
    }
  }

  private parseValues(
    columns: GatheredColumn[],
    values: Record<string, unknown>,
  ): GatheredItemValues {
    const errors: string[] = [];
    const parsed: GatheredItemValues = {};
    const columnKeys = new Set(columns.map(({ key }) => key));

    for (const key of Object.keys(values))
      if (!columnKeys.has(key))
        errors.push(`A coluna "${key}" não existe nesta coleção`);

    for (const { key, type, required } of columns) {
      const raw = values[key];

      if (this.isEmptyValue(raw)) {
        if (required) errors.push(`A coluna "${key}" é obrigatória`);

        continue;
      }

      const value = this.parseValue(type, raw);

      if (value === undefined)
        errors.push(`A coluna "${key}" deve ser do tipo ${type}`);
      else parsed[key] = value;
    }

    if (errors.length > 0) throw new UnprocessableEntityException(errors);

    return parsed;
  }
  //#endregion

  //#region Public methods
  async create(owner: string, dto: CreateGatheredDto) {
    const gathered = await this.gatheredRepository.create({
      owner,
      name: dto.name,
      description: dto.description,
      columns: this.toColumns(dto.columns),
    });

    return this.toResponse(gathered);
  }

  async findAll(owner: string) {
    const gathereds = await this.gatheredRepository.findAllByOwner(owner);

    return gathereds.map((gathered) => this.toResponse(gathered));
  }

  async findOne(owner: string, gatheredId: string) {
    const gathered = await this.findOwnedGathered(owner, gatheredId);

    return this.toResponse(gathered);
  }

  async update(owner: string, gatheredId: string, dto: UpdateGatheredDto) {
    const current = await this.findOwnedGathered(owner, gatheredId);

    const data: UpdateGatheredData = {};
    let removedKeys: string[] = [];

    if (dto.name !== undefined) data.name = dto.name;

    if (dto.description !== undefined) data.description = dto.description;

    if (dto.columns !== undefined) {
      const columns = this.toColumns(dto.columns);
      this.ensureColumnTypesUnchanged(current.columns, columns);

      const nextKeys = new Set(columns.map(({ key }) => key));
      removedKeys = current.columns
        .map(({ key }) => key)
        .filter((key) => !nextKeys.has(key));

      data.columns = columns;
    }

    const updated = await this.gatheredRepository.update(
      gatheredId,
      owner,
      data,
    );

    if (!updated) throw new NotFoundException('Coleção não encontrada');

    await Promise.all(
      removedKeys.map((key) =>
        this.gatheredItemRepository.removeColumnValues(gatheredId, key),
      ),
    );

    return this.toResponse(updated);
  }

  async remove(owner: string, gatheredId: string): Promise<void> {
    const deleted = await this.gatheredRepository.delete(gatheredId, owner);

    if (!deleted) throw new NotFoundException('Coleção não encontrada');

    await this.gatheredItemRepository.deleteAllByGathered(gatheredId);
  }

  async createItem(owner: string, gatheredId: string, dto: GatheredItemDto) {
    const gathered = await this.findOwnedGathered(owner, gatheredId);
    const values = this.parseValues(gathered.columns, dto.values);

    const item = await this.gatheredItemRepository.create(gatheredId, values);

    return this.toItemResponse(item);
  }

  async findItems(
    owner: string,
    gatheredId: string,
    { limit, afterId, afterCreatedAt }: FindGatheredItemsQueryDto,
  ) {
    await this.findOwnedGathered(owner, gatheredId);

    const after =
      afterId !== undefined && afterCreatedAt !== undefined
        ? { id: afterId, createdAt: afterCreatedAt }
        : undefined;

    const items = await this.gatheredItemRepository.findPageByGathered(
      gatheredId,
      { limit: limit + 1, after },
    );

    const hasMore = items.length > limit;
    const page = items.slice(0, limit);
    const last = page[page.length - 1];

    return {
      items: page.map((item) => this.toItemResponse(item)),
      nextCursor: hasMore
        ? { afterId: last._id.toString(), afterCreatedAt: last.createdAt }
        : null,
    };
  }

  async findItem(owner: string, gatheredId: string, itemId: string) {
    await this.findOwnedGathered(owner, gatheredId);

    const item = await this.gatheredItemRepository.findByIdAndGathered(
      itemId,
      gatheredId,
    );

    if (!item) throw new NotFoundException('Item não encontrado');

    return this.toItemResponse(item);
  }

  async updateItem(
    owner: string,
    gatheredId: string,
    itemId: string,
    dto: GatheredItemDto,
  ) {
    const gathered = await this.findOwnedGathered(owner, gatheredId);
    const values = this.parseValues(gathered.columns, dto.values);

    const item = await this.gatheredItemRepository.updateValues(
      itemId,
      gatheredId,
      values,
    );

    if (!item) throw new NotFoundException('Item não encontrado');

    return this.toItemResponse(item);
  }

  async removeItem(
    owner: string,
    gatheredId: string,
    itemId: string,
  ): Promise<void> {
    await this.findOwnedGathered(owner, gatheredId);

    const item = await this.gatheredItemRepository.delete(itemId, gatheredId);

    if (!item) throw new NotFoundException('Item não encontrado');
  }
  //#endregion
}
