import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';

import { Gathered, type GatheredDocument } from '../schemas/gathered.schema.js';

export type CreateGatheredData = Pick<Gathered, 'owner' | 'name' | 'columns'> &
  Partial<Pick<Gathered, 'description'>>;

export type UpdateGatheredData = Partial<
  Pick<Gathered, 'name' | 'description' | 'columns'>
>;

@Injectable()
export class GatheredRepository {
  constructor(
    @InjectModel(Gathered.name)
    private readonly gatheredModel: Model<GatheredDocument>,
  ) {}

  create(data: CreateGatheredData): Promise<GatheredDocument> {
    const gathered = new this.gatheredModel(data);
    return gathered.save();
  }

  findByIdAndOwner(
    id: string,
    owner: string,
  ): Promise<GatheredDocument | null> {
    return this.gatheredModel.findOne({ _id: id, owner }).exec();
  }

  findAllByOwner(owner: string): Promise<GatheredDocument[]> {
    return this.gatheredModel.find({ owner }).sort({ createdAt: -1 }).exec();
  }

  update(
    id: string,
    owner: string,
    data: UpdateGatheredData,
  ): Promise<GatheredDocument | null> {
    return this.gatheredModel
      .findOneAndUpdate(
        { _id: id, owner },
        { $set: data },
        { returnDocument: 'after', runValidators: true },
      )
      .exec();
  }

  delete(id: string, owner: string): Promise<GatheredDocument | null> {
    return this.gatheredModel.findOneAndDelete({ _id: id, owner }).exec();
  }
}
