import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { NotFoundException, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { JwtAuthGuard } from '@/features/auth/guards/jwt-auth.guard.js';
import { GatheredController } from '@/features/gathered/controllers/gathered.controller.js';
import { GatheredColumnType } from '@/features/gathered/enums/column-type.enum.js';
import { GatheredService } from '@/features/gathered/services/gathered.service.js';
import {
  GATHERED_ID,
  GATHERED_ITEM_ID,
  GATHERED_OWNER,
} from '@test/factories/gathered.factory.js';

describe('GatheredController', () => {
  let app: INestApplication<App>;

  const user = {
    id: GATHERED_OWNER,
    email: 'paulo@example.com',
    username: 'paulo_campos',
  };

  const guardMock = {
    canActivate: vi.fn((context: ExecutionContext) => {
      context.switchToHttp().getRequest<{ user: typeof user }>().user = user;
      return true;
    }),
  };

  const serviceMock = {
    create: vi.fn(),
    findAll: vi.fn(),
    findOne: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    createItem: vi.fn(),
    findItems: vi.fn(),
    findItem: vi.fn(),
    updateItem: vi.fn(),
    removeItem: vi.fn(),
  };

  const column = {
    key: 'titulo',
    label: 'Título',
    type: GatheredColumnType.TEXT,
  };

  const http = () => request(app.getHttpServer());

  beforeEach(async () => {
    vi.clearAllMocks();

    const module = await Test.createTestingModule({
      controllers: [GatheredController],
      providers: [{ provide: GatheredService, useValue: serviceMock }],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue(guardMock)
      .compile();

    app = module.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('deve exigir autenticação em todas as rotas', async () => {
    guardMock.canActivate.mockReturnValueOnce(false);

    await http().get('/gathered').expect(403);

    expect(serviceMock.findAll).not.toHaveBeenCalled();
  });

  describe('coleções', () => {
    it('POST /gathered cria a coleção do usuário autenticado', async () => {
      const created = { id: GATHERED_ID, name: 'Livros' };
      serviceMock.create.mockResolvedValue(created);

      const response = await http()
        .post('/gathered')
        .send({ name: '  Livros  ', columns: [column] })
        .expect(201);

      expect(response.body).toEqual(created);
      expect(serviceMock.create).toHaveBeenCalledWith(GATHERED_OWNER, {
        name: 'Livros',
        columns: [column],
      });
    });

    it('POST /gathered rejeita corpo inválido sem chamar o service', async () => {
      await http()
        .post('/gathered')
        .send({ name: '', columns: [], extra: true })
        .expect(400);

      expect(serviceMock.create).not.toHaveBeenCalled();
    });

    it('GET /gathered lista as coleções do usuário', async () => {
      serviceMock.findAll.mockResolvedValue([]);

      await http().get('/gathered').expect(200, []);

      expect(serviceMock.findAll).toHaveBeenCalledWith(GATHERED_OWNER);
    });

    it('GET /gathered/:gatheredId retorna a coleção', async () => {
      serviceMock.findOne.mockResolvedValue({ id: GATHERED_ID });

      await http().get(`/gathered/${GATHERED_ID}`).expect(200);

      expect(serviceMock.findOne).toHaveBeenCalledWith(
        GATHERED_OWNER,
        GATHERED_ID,
      );
    });

    it('GET /gathered/:gatheredId rejeita id malformado com 400', async () => {
      const response = await http().get('/gathered/123').expect(400);

      expect(response.body.message).toEqual([
        'gatheredId must be a mongodb id',
      ]);
      expect(serviceMock.findOne).not.toHaveBeenCalled();
    });

    it('GET /gathered/:gatheredId propaga o 404 do service', async () => {
      serviceMock.findOne.mockRejectedValue(
        new NotFoundException('Coleção não encontrada'),
      );

      await http().get(`/gathered/${GATHERED_ID}`).expect(404);
    });

    it('PATCH /gathered/:gatheredId atualiza a coleção', async () => {
      serviceMock.update.mockResolvedValue({ id: GATHERED_ID });

      await http()
        .patch(`/gathered/${GATHERED_ID}`)
        .send({ name: 'Livros lidos' })
        .expect(200);

      expect(serviceMock.update).toHaveBeenCalledWith(
        GATHERED_OWNER,
        GATHERED_ID,
        { name: 'Livros lidos' },
      );
    });

    it('DELETE /gathered/:gatheredId remove a coleção e responde 204', async () => {
      serviceMock.remove.mockResolvedValue(undefined);

      await http().delete(`/gathered/${GATHERED_ID}`).expect(204);

      expect(serviceMock.remove).toHaveBeenCalledWith(
        GATHERED_OWNER,
        GATHERED_ID,
      );
    });
  });

  describe('itens', () => {
    const values = { titulo: 'Duna' };

    it('POST /gathered/:gatheredId/items cria um item', async () => {
      serviceMock.createItem.mockResolvedValue({
        id: GATHERED_ITEM_ID,
        values,
      });

      await http()
        .post(`/gathered/${GATHERED_ID}/items`)
        .send({ values })
        .expect(201);

      expect(serviceMock.createItem).toHaveBeenCalledWith(
        GATHERED_OWNER,
        GATHERED_ID,
        { values },
      );
    });

    it('POST /gathered/:gatheredId/items rejeita values que não seja objeto', async () => {
      await http()
        .post(`/gathered/${GATHERED_ID}/items`)
        .send({ values: ['Duna'] })
        .expect(400);

      expect(serviceMock.createItem).not.toHaveBeenCalled();
    });

    it('GET /gathered/:gatheredId/items converte a query de paginação', async () => {
      serviceMock.findItems.mockResolvedValue({ items: [], nextCursor: null });

      await http()
        .get(`/gathered/${GATHERED_ID}/items`)
        .query({
          limit: '10',
          afterId: GATHERED_ITEM_ID,
          afterCreatedAt: '2026-12-01T00:00:00.000Z',
        })
        .expect(200, { items: [], nextCursor: null });

      expect(serviceMock.findItems).toHaveBeenCalledWith(
        GATHERED_OWNER,
        GATHERED_ID,
        {
          limit: 10,
          afterId: GATHERED_ITEM_ID,
          afterCreatedAt: new Date('2026-12-01T00:00:00.000Z'),
        },
      );
    });

    it('GET /gathered/:gatheredId/items usa o limite padrão', async () => {
      serviceMock.findItems.mockResolvedValue({ items: [], nextCursor: null });

      await http().get(`/gathered/${GATHERED_ID}/items`).expect(200);

      expect(serviceMock.findItems).toHaveBeenCalledWith(
        GATHERED_OWNER,
        GATHERED_ID,
        { limit: 20 },
      );
    });

    it('GET /gathered/:gatheredId/items/:itemId retorna o item', async () => {
      serviceMock.findItem.mockResolvedValue({ id: GATHERED_ITEM_ID });

      await http()
        .get(`/gathered/${GATHERED_ID}/items/${GATHERED_ITEM_ID}`)
        .expect(200);

      expect(serviceMock.findItem).toHaveBeenCalledWith(
        GATHERED_OWNER,
        GATHERED_ID,
        GATHERED_ITEM_ID,
      );
    });

    it('GET /gathered/:gatheredId/items/:itemId rejeita ids malformados', async () => {
      const response = await http().get('/gathered/x/items/y').expect(400);

      expect(response.body.message).toEqual([
        'itemId must be a mongodb id',
        'gatheredId must be a mongodb id',
      ]);
      expect(serviceMock.findItem).not.toHaveBeenCalled();
    });

    it('PUT /gathered/:gatheredId/items/:itemId substitui os valores do item', async () => {
      serviceMock.updateItem.mockResolvedValue({
        id: GATHERED_ITEM_ID,
        values,
      });

      await http()
        .put(`/gathered/${GATHERED_ID}/items/${GATHERED_ITEM_ID}`)
        .send({ values })
        .expect(200);

      expect(serviceMock.updateItem).toHaveBeenCalledWith(
        GATHERED_OWNER,
        GATHERED_ID,
        GATHERED_ITEM_ID,
        { values },
      );
    });

    it('DELETE /gathered/:gatheredId/items/:itemId remove o item e responde 204', async () => {
      serviceMock.removeItem.mockResolvedValue(undefined);

      await http()
        .delete(`/gathered/${GATHERED_ID}/items/${GATHERED_ITEM_ID}`)
        .expect(204);

      expect(serviceMock.removeItem).toHaveBeenCalledWith(
        GATHERED_OWNER,
        GATHERED_ID,
        GATHERED_ITEM_ID,
      );
    });
  });
});
