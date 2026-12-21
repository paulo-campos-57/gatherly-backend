import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';

import {
  GatheredItem,
  type GatheredItemDocument,
  type GatheredItemValue,
} from '../schemas/gathered-item.schema.js';

export type GatheredItemValues = Record<string, GatheredItemValue>;

export type GatheredItemCursor = {
  createdAt: Date;
  id: string;
};

export type FindGatheredItemsOptions = {
  limit: number;
  after?: GatheredItemCursor;
};

@Injectable()
export class GatheredItemRepository {
  constructor(
    @InjectModel(GatheredItem.name)
    private readonly gatheredItemModel: Model<GatheredItemDocument>,
  ) {}

  create(
    gatheredId: string,
    values: GatheredItemValues,
  ): Promise<GatheredItemDocument> {
    const item = new this.gatheredItemModel({ gathered: gatheredId, values });
    return item.save();
  }

  findByIdAndGathered(
    id: string,
    gatheredId: string,
  ): Promise<GatheredItemDocument | null> {
    return this.gatheredItemModel
      .findOne({ _id: id, gathered: gatheredId })
      .exec();
  }

  findPageByGathered(
    gatheredId: string,
    { limit, after }: FindGatheredItemsOptions,
  ): Promise<GatheredItemDocument[]> {
    const filter = after
      ? {
          gathered: gatheredId,
          $or: [
            { createdAt: { $lt: after.createdAt } },
            { createdAt: after.createdAt, _id: { $lt: after.id } },
          ],
        }
      : { gathered: gatheredId };

    return this.gatheredItemModel
      .find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .limit(limit)
      .exec();
  }

  countByGathered(gatheredId: string): Promise<number> {
    return this.gatheredItemModel
      .countDocuments({ gathered: gatheredId })
      .exec();
  }

  updateValues(
    id: string,
    gatheredId: string,
    values: GatheredItemValues,
  ): Promise<GatheredItemDocument | null> {
    return this.gatheredItemModel
      .findOneAndUpdate(
        { _id: id, gathered: gatheredId },
        { $set: { values } },
        { returnDocument: 'after', runValidators: true },
      )
      .exec();
  }

  delete(id: string, gatheredId: string): Promise<GatheredItemDocument | null> {
    return this.gatheredItemModel
      .findOneAndDelete({ _id: id, gathered: gatheredId })
      .exec();
  }

  async deleteAllByGathered(gatheredId: string): Promise<number> {
    const result = await this.gatheredItemModel
      .deleteMany({ gathered: gatheredId })
      .exec();

    return result.deletedCount;
  }

  async removeColumnValues(gatheredId: string, key: string): Promise<number> {
    const result = await this.gatheredItemModel
      .updateMany(
        { gathered: gatheredId },
        { $unset: { [`values.${key}`]: '' } },
      )
      .exec();

    return result.modifiedCount;
  }
}
