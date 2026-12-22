export type BibleQaSectionId =
  | 'conhecimentos-gerais'
  | 'salvacao-igreja-missoes'
  | 'conhece-sua-biblia';

export interface BibleQaBookMeta {
  title: string;
  subtitle: string;
  author: string;
  publisher: string;
  city: string;
  year: number;
  edition: string;
  isbn: string;
  cdd: string;
  coverCredit: string;
  editorialCoordination: string;
  epubLayout: string;
  originalPdfPath: string;
  totalPages: number;
  totalItems: number;
  highestNumber: number;
  skippedOriginalNumbers: number[];
  skippedNumbersNote: string;
}

export interface BibleQaIntroduction {
  title: string;
  signature: string;
  paragraphs: string[];
}

export interface BibleQaSection {
  id: BibleQaSectionId;
  title: string;
  shortTitle: string;
  description: string;
  startNumber: number;
  endNumber: number;
  count: number;
}

export interface BibleQaItem {
  number: number;
  sectionId: BibleQaSectionId;
  question: string;
  answer: string;
  bibleReferences: string[];
  books: string[];
  characters: string[];
  themes: string[];
  isEditorialComplement?: boolean;
}

export interface BibleQaDataset {
  book: BibleQaBookMeta;
  introduction: BibleQaIntroduction;
  sections: BibleQaSection[];
  items: BibleQaItem[];
}

export type BibleQaHighlightColor = 'gold' | 'emerald' | 'sky' | 'rose' | 'violet';

export interface BibleQaPreferences {
  fontSize: number;
  lastQuestionNumber: number;
  readQuestionNumbers: number[];
  updatedAt: string;
}

export interface BibleQaFavorite {
  qaKey: string;
  questionNumber: number;
  questionSnapshot: string;
  sectionId: BibleQaSectionId;
  createdAt: string;
}

export interface BibleQaHighlight {
  qaKey: string;
  questionNumber: number;
  color: BibleQaHighlightColor;
  questionSnapshot: string;
  updatedAt: string;
}

export interface BibleQaNote {
  qaKey: string;
  questionNumber: number;
  questionSnapshot: string;
  content: string;
  themeTag: string;
  updatedAt: string;
}

export interface BibleQaUserData {
  preferences: BibleQaPreferences;
  favorites: Record<string, BibleQaFavorite>;
  highlights: Record<string, BibleQaHighlight>;
  notes: Record<string, BibleQaNote>;
}

export type BibleQaPersonalScope = 'all' | 'favorites' | 'highlighted' | 'noted';

export interface BibleQaFilterState {
  query: string;
  sectionId: BibleQaSectionId | 'all';
  book: string;
  character: string;
  theme: string;
  personalScope: BibleQaPersonalScope;
}

export type BibleQaShareMode = 'qa' | 'question-only';

export interface BibleQaBibleTarget {
  bookId: string;
  bookName: string;
  chapter: number;
  verse?: number;
}
