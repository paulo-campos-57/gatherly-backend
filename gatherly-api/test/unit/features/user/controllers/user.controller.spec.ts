import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { ForbiddenException, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { JwtAuthGuard } from '@/features/auth/guards/jwt-auth.guard.js';
import { UserController } from '@/features/user/controllers/user.controller.js';
import { UserService } from '@/features/user/services/user.service.js';

describe('UserController', () => {
  let app: INestApplication<App>;

  const user = {
    id: '2e7ac8a0-ec8c-4b6f-9623-f3c90f0e4f1f',
    email: 'paulo@example.com',
    username: 'paulo_campos',
  };
  const otherUserId = 'c1b9e4ec-6e65-4cd2-829b-9163a57a1247';

  const guardMock = {
    canActivate: vi.fn((context: ExecutionContext) => {
      context.switchToHttp().getRequest<{ user: typeof user }>().user = user;
      return true;
    }),
  };

  const serviceMock = {
    create: vi.fn(),
    findAll: vi.fn(),
    search: vi.fn(),
    findOne: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
  };

  const http = () => request(app.getHttpServer());

  beforeEach(async () => {
    vi.clearAllMocks();

    const module = await Test.createTestingModule({
      controllers: [UserController],
      providers: [{ provide: UserService, useValue: serviceMock }],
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

  describe('autenticação', () => {
    it('POST /users é público, para permitir o cadastro', async () => {
      guardMock.canActivate.mockReturnValue(false);
      serviceMock.create.mockResolvedValue({ id: user.id });

      await http()
        .post('/users')
        .send({
          name: 'Paulo Campos',
          email: 'paulo@example.com',
          username: 'paulo_campos',
          password: 'SenhaSegura123',
        })
        .expect(201);

      expect(guardMock.canActivate).not.toHaveBeenCalled();
      expect(serviceMock.create).toHaveBeenCalledOnce();
    });

    it.each([
      ['get', '/users'],
      ['get', '/users/search?query=paulo'],
      ['get', '/users/me'],
      ['get', `/users/${user.id}`],
      ['patch', `/users/${user.id}`],
      ['delete', `/users/${user.id}`],
    ] as const)('%s %s exige autenticação', async (method, url) => {
      guardMock.canActivate.mockReturnValue(false);

      await http()[method](url).expect(403);

      expect(guardMock.canActivate).toHaveBeenCalledOnce();
      for (const handler of Object.values(serviceMock))
        expect(handler).not.toHaveBeenCalled();
    });
  });

  describe('rotas autenticadas', () => {
    beforeEach(() => {
      guardMock.canActivate.mockImplementation((context: ExecutionContext) => {
        context.switchToHttp().getRequest<{ user: typeof user }>().user = user;
        return true;
      });
    });

    it('GET /users lista os usuários', async () => {
      serviceMock.findAll.mockResolvedValue([]);

      await http().get('/users').expect(200, []);
    });

    it('GET /users/search busca pelo termo informado', async () => {
      serviceMock.search.mockResolvedValue([]);

      await http().get('/users/search').query({ query: 'paulo' }).expect(200);

      expect(serviceMock.search).toHaveBeenCalledWith('paulo');
    });

    it('GET /users/search remove espaços do termo e rejeita termo em branco ou repetido', async () => {
      serviceMock.search.mockResolvedValue([]);

      await http()
        .get('/users/search')
        .query({ query: '  paulo  ' })
        .expect(200);
      expect(serviceMock.search).toHaveBeenCalledWith('paulo');

      await http().get('/users/search').query({ query: '   ' }).expect(400);
      await http().get('/users/search?query=a&query=b').expect(400);

      expect(serviceMock.search).toHaveBeenCalledOnce();
    });

    it('GET /users/me retorna o usuário autenticado', async () => {
      await http().get('/users/me').expect(200, user);
    });

    it('GET /users/:id retorna o usuário', async () => {
      serviceMock.findOne.mockResolvedValue({ id: user.id });

      await http().get(`/users/${user.id}`).expect(200);

      expect(serviceMock.findOne).toHaveBeenCalledWith(user.id);
    });

    it('PATCH /users/:id envia ao service quem está pedindo a alteração', async () => {
      serviceMock.update.mockResolvedValue({ id: user.id });

      await http()
        .patch(`/users/${user.id}`)
        .send({ name: 'Novo nome' })
        .expect(200);

      expect(serviceMock.update).toHaveBeenCalledWith(user.id, user.id, {
        name: 'Novo nome',
      });
    });

    it('PATCH /users/:id responde 403 quando o service recusa alterar outra conta', async () => {
      serviceMock.update.mockRejectedValue(
        new ForbiddenException('Você só pode alterar a sua própria conta'),
      );

      await http()
        .patch(`/users/${otherUserId}`)
        .send({ name: 'Invasor' })
        .expect(403);

      expect(serviceMock.update).toHaveBeenCalledWith(user.id, otherUserId, {
        name: 'Invasor',
      });
    });

    it('DELETE /users/:id envia ao service quem está pedindo a remoção', async () => {
      serviceMock.remove.mockResolvedValue(undefined);

      await http().delete(`/users/${user.id}`).expect(204);

      expect(serviceMock.remove).toHaveBeenCalledWith(user.id, user.id);
    });

    it('rejeita id que não é UUID com 400', async () => {
      await http().get('/users/123').expect(400);

      expect(serviceMock.findOne).not.toHaveBeenCalled();
    });
  });
});
