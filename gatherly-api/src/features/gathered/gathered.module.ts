import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { GatheredController } from './controllers/gathered.controller.js';
import { GatheredItemRepository } from './repositories/gathered-item.repository.js';
import { GatheredRepository } from './repositories/gathered.repository.js';
import {
  GatheredItem,
  GatheredItemSchema,
} from './schemas/gathered-item.schema.js';
import { Gathered, GatheredSchema } from './schemas/gathered.schema.js';
import { GatheredService } from './services/gathered.service.js';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Gathered.name, schema: GatheredSchema },
      { name: GatheredItem.name, schema: GatheredItemSchema },
    ]),
  ],
  controllers: [GatheredController],
  providers: [GatheredService, GatheredRepository, GatheredItemRepository],
  exports: [GatheredRepository, GatheredItemRepository],
})
export class GatheredModule {}
