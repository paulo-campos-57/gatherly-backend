import type { ExecutionContext } from '@nestjs/common';
import { describe, expect, it } from 'vitest';

import { getCurrentUser } from '@/features/auth/decorators/current-user.decorator.js';

describe('CurrentUser', () => {
  it('retorna o usuário autenticado da requisição', () => {
    const user = {
      id: '2e7ac8a0-ec8c-4b6f-9623-f3c90f0e4f1f',
      email: 'paulo@example.com',
      username: 'paulo_campos',
    };
    const context = {
      switchToHttp: () => ({ getRequest: () => ({ user }) }),
    } as unknown as ExecutionContext;

    expect(getCurrentUser(undefined, context)).toBe(user);
  });
});
