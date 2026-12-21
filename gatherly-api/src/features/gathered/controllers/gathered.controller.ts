import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';

import { GatheredService } from '../services/gathered.service.js';
import { CreateGatheredDto } from '../dto/create-gathered.dto.js';
import { UpdateGatheredDto } from '../dto/update-gathered.dto.js';
import { GatheredItemDto } from '../dto/gathered-item.dto.js';
import { FindGatheredItemsQueryDto } from '../dto/find-gathered-items-query.dto.js';
import {
  GatheredItemParamsDto,
  GatheredParamsDto,
} from '../dto/gathered-params.dto.js';

import type { AuthenticatedUser } from '../../auth/types/authenticated-user.type.js';

import { CurrentUser } from '../../auth/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard.js';

@Controller('gathered')
@UseGuards(JwtAuthGuard)
export class GatheredController {
  constructor(private readonly gatheredService: GatheredService) {}

  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateGatheredDto,
  ) {
    return this.gatheredService.create(user.id, dto);
  }

  @Get()
  findAll(@CurrentUser() user: AuthenticatedUser) {
    return this.gatheredService.findAll(user.id);
  }

  @Get(':gatheredId')
  findOne(
    @CurrentUser() user: AuthenticatedUser,
    @Param() { gatheredId }: GatheredParamsDto,
  ) {
    return this.gatheredService.findOne(user.id, gatheredId);
  }

  @Patch(':gatheredId')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param() { gatheredId }: GatheredParamsDto,
    @Body() dto: UpdateGatheredDto,
  ) {
    return this.gatheredService.update(user.id, gatheredId, dto);
  }

  @Delete(':gatheredId')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param() { gatheredId }: GatheredParamsDto,
  ) {
    return this.gatheredService.remove(user.id, gatheredId);
  }

  @Post(':gatheredId/items')
  createItem(
    @CurrentUser() user: AuthenticatedUser,
    @Param() { gatheredId }: GatheredParamsDto,
    @Body() dto: GatheredItemDto,
  ) {
    return this.gatheredService.createItem(user.id, gatheredId, dto);
  }

  @Get(':gatheredId/items')
  findItems(
    @CurrentUser() user: AuthenticatedUser,
    @Param() { gatheredId }: GatheredParamsDto,
    @Query() query: FindGatheredItemsQueryDto,
  ) {
    return this.gatheredService.findItems(user.id, gatheredId, query);
  }

  @Get(':gatheredId/items/:itemId')
  findItem(
    @CurrentUser() user: AuthenticatedUser,
    @Param() { gatheredId, itemId }: GatheredItemParamsDto,
  ) {
    return this.gatheredService.findItem(user.id, gatheredId, itemId);
  }

  @Put(':gatheredId/items/:itemId')
  updateItem(
    @CurrentUser() user: AuthenticatedUser,
    @Param() { gatheredId, itemId }: GatheredItemParamsDto,
    @Body() dto: GatheredItemDto,
  ) {
    return this.gatheredService.updateItem(user.id, gatheredId, itemId, dto);
  }

  @Delete(':gatheredId/items/:itemId')
  @HttpCode(HttpStatus.NO_CONTENT)
  removeItem(
    @CurrentUser() user: AuthenticatedUser,
    @Param() { gatheredId, itemId }: GatheredItemParamsDto,
  ) {
    return this.gatheredService.removeItem(user.id, gatheredId, itemId);
  }
}
