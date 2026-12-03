import type { ExecutionContext } from '@nestjs/common';
import { createParamDecorator } from '@nestjs/common';

import type { AuthenticatedUser } from '../types/authenticated-user.type.js';

export const getCurrentUser = (
  _data: unknown,
  context: ExecutionContext,
): AuthenticatedUser =>
  context.switchToHttp().getRequest<{ user: AuthenticatedUser }>().user;

/**
 * Injeta o usuário autenticado (preenchido pelo `JwtAuthGuard`) no handler.
 *
 * @example
 * findAll(@CurrentUser() user: AuthenticatedUser) {}
 */
export const CurrentUser = createParamDecorator(getCurrentUser);
