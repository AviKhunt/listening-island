import { sculpt } from '../sculpt/mesher';
import type { HeadParts } from './head';
import { HEAD_BOX, JAW_BOX, lowerJaw, upperHead } from './skull';

export const carveHead = (cell: number): HeadParts => ({
  upper: sculpt(upperHead, HEAD_BOX, cell),
  jaw: sculpt(lowerJaw, JAW_BOX, cell),
});
