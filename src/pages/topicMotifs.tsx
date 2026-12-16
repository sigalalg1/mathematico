import type { ReactNode } from 'react';
import { GridGlyph } from '../components/icons';
import { grade1A01A03TopicMotifs } from '../grade1/activities';
import { grade1A04A07TopicMotifs } from '../grade1/a04a07/registry';
import { grade1BooksTopicMotifs } from '../grade1/books/registry';
import { grade2MeasuresTopicMotifs } from '../grade2/measures/registry';
import { grade2bTopicMotifs } from '../grade2/b/registry';
import { grade2Book8TopicMotifs } from '../grade2/book8/registry';
import { grade2Books57TopicMotifs } from '../grade2/books57/registry';
import { grade2ATopicMotifs } from '../grade2/a/registry';
import { grade3bTopicMotifs } from '../grade3/b/registry';
import { grade3cTopicMotifs } from '../grade3/c/registry';
import { grade3ATopicMotifs } from '../grade3/a/registry';
import { grade5FractionsTopicMotifs } from '../grade5/fractions/registry';
import { grade5NumbersTopicMotifs } from '../grade5/numbers/registry';
import { grade5DecTopicMotifs } from '../grade5/decimals/registry';

/**
 * Each topic is represented by its own mathematical notation rather than a
 * generic educational icon, so the listing reads as mathematics at a glance.
 */
export const TOPIC_MOTIF: Record<string, ReactNode> = {
  arithmeticFluency: '+',
  geometryAnglesTriangles: '△',
  divisionWithRemainder: '÷',
  simpleFractions: '½',
  fractionsPart1: '¾',
  multiplication: '×',
  penaltyShootout: '+',
  coordinateSystem: <GridGlyph className="card-icon-svg" />,
  signedNumbers: '±',
  fractions: '⅓',
  geometry: '∠',
  algebraBasics: 'x²',
  decimalPlaceValue: '#',
  ...grade1A01A03TopicMotifs,
  ...grade1A04A07TopicMotifs,
  ...grade1BooksTopicMotifs,
  ...grade2bTopicMotifs,
  ...grade2Book8TopicMotifs,
  ...grade2Books57TopicMotifs,
  grade1NumbersTo100: '100',
  grade1WholeTens: '10',
  grade1DataTime: '◔',
  ...grade2MeasuresTopicMotifs,
  ...grade2ATopicMotifs,
  ...grade3bTopicMotifs,
  ...grade3cTopicMotifs,
  ...grade3ATopicMotifs,
  ...grade5FractionsTopicMotifs,
  ...grade5NumbersTopicMotifs,
  ...grade5DecTopicMotifs,
};
