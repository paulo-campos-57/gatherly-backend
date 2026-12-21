import { Mongoose } from 'mongoose';
import { describe, expect, it } from 'vitest';

import { User, UserSchema } from '@/features/user/schemas/user.schema.js';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe('UserSchema', () => {
  const UserModel = new Mongoose().model(User.name, UserSchema);

  const makeData = () => ({
    name: 'Paulo Campos',
    email: 'paulo.campos@example.com',
    username: 'paulo_campos',
    password: 'hash',
  });

  it('deve gerar um UUID v4 como id por padrão', () => {
    const user = new UserModel(makeData());

    expect(user.id).toMatch(UUID_REGEX);
  });

  it('deve gerar ids distintos para cada documento', () => {
    const first = new UserModel(makeData());
    const second = new UserModel(makeData());

    expect(first.id).not.toBe(second.id);
  });

  it('deve preservar o id informado explicitamente', () => {
    const id = '2e7ac8a0-ec8c-4b6f-9623-f3c90f0e4f1f';
    const user = new UserModel({ ...makeData(), id });

    expect(user.id).toBe(id);
  });

  it('deve normalizar email e username para minúsculas e sem espaços', () => {
    const user = new UserModel({
      ...makeData(),
      email: '  PAULO.CAMPOS@EXAMPLE.COM  ',
      username: '  Paulo_Campos  ',
    });

    expect(user.email).toBe('paulo.campos@example.com');
    expect(user.username).toBe('paulo_campos');
  });

  it('deve aplicar os valores padrão dos campos opcionais', () => {
    const user = new UserModel(makeData());

    expect(user.avatarUrl).toBeNull();
    expect(user.bio).toBeNull();
    expect(user.isActive).toBe(true);
    expect(user.lastLoginAt).toBeNull();
  });

  it('não deve selecionar a senha por padrão, mas deve selecionar o username', () => {
    expect(UserSchema.path('password').options.select).toBe(false);
    expect(UserSchema.path('username').options.select).toBeUndefined();
  });
});
