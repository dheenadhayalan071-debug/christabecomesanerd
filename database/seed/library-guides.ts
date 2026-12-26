import type { Guide } from './library-types';
import { ECO_GUIDES } from './library-guides-eco';
import { HISTORY_GUIDES } from './library-guides-history';
import { GEOGRAPHY_GUIDES } from './library-guides-geography';
import { ENGLISH_GUIDES } from './library-guides-english';

export const GUIDES: Record<string, Guide> = {
  ...ECO_GUIDES,
  ...HISTORY_GUIDES,
  ...GEOGRAPHY_GUIDES,
  ...ENGLISH_GUIDES,
};
