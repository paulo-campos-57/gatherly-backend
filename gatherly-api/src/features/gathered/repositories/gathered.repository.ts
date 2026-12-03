import type { Gathered } from '../schemas/gathered.schema.js';

export type CreateGatheredData = Pick<Gathered, 'owner' | 'name' | 'columns'> &
  Partial<Pick<Gathered, 'description'>>;
