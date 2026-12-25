import { BIBLE_BOOK_BY_ID } from '../data/bibleBooks';
import {
  ResolvedReading365Scope,
  RoletaBibleRef,
  RoletaQuestion,
  RoletaValidationIssue,
  RoletaValidationReport,
} from '../types/roleta';
import { findBibleBook } from './roletaReading365';

function normalizeCompareText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenJaccardSimilarity(a: string, b: string): number {
  const setA = new Set(normalizeCompareText(a).split(' ').filter((t) => t.length > 2));
  const setB = new Set(normalizeCompareText(b).split(' ').filter((t) => t.length > 2));
  if (setA.size === 0 || setB.size === 0) return 0;
  let intersection = 0;
  for (const token of setA) {
    if (setB.has(token)) intersection++;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

export function formatBibleRefLabel(ref: {
  bookName: string;
  chapter: number;
  verseStart?: number;
  verseEnd?: number;
}): string {
  if (!ref.verseStart) return `${ref.bookName} ${ref.chapter}`;
  if (ref.verseEnd && ref.verseEnd > ref.verseStart) {
    return `${ref.bookName} ${ref.chapter}:${ref.verseStart}-${ref.verseEnd}`;
  }
  return `${ref.bookName} ${ref.chapter}:${ref.verseStart}`;
}

/**
 * Extracts a structured RoletaBibleRef from a raw Portuguese reference string such as:
 * "Mateus 4.18", "1 Samuel 17:45-47", "Gênesis 2:24", "Judas 3" (single-chapter book -> chapter 1, verse 3).
 */
export function parseBibleRefFromText(rawText: string): RoletaBibleRef | null {
  if (!rawText) return null;
  const regex =
    /\b((?:[1-3]\s*)?[A-Za-zÀ-ÖØ-öø-ÿ]{2,}(?:\s+(?:de|dos|das)\s+[A-Za-zÀ-ÖØ-öø-ÿ]+)?)\s+(\d{1,3})(?:[:.,](\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?)?/g;

  let match: RegExpExecArray | null;
  while ((match = regex.exec(rawText)) !== null) {
    const book = findBibleBook(match[1]);
    if (!book) continue;
    const num1 = Number(match[2]);
    const num2 = match[3] ? Number(match[3]) : undefined;
    const num3 = match[4] ? Number(match[4]) : undefined;

    if (book.chaptersCount === 1) {
      // Single-chapter book: "Judas 3" means chapter 1 verse 3; "Judas 1:3" means chapter 1 verse 3
      const verseStart = num2 !== undefined ? num2 : num1;
      const verseEnd = num3;
      return {
        bookId: book.id,
        bookName: book.name,
        chapter: 1,
        verseStart: verseStart >= 1 ? verseStart : undefined,
        verseEnd: verseEnd && verseEnd >= verseStart ? verseEnd : undefined,
        label: formatBibleRefLabel({
          bookName: book.name,
          chapter: 1,
          verseStart: verseStart >= 1 ? verseStart : undefined,
          verseEnd,
        }),
      };
    }

    if (num1 >= 1 && num1 <= book.chaptersCount) {
      return {
        bookId: book.id,
        bookName: book.name,
        chapter: num1,
        verseStart: num2,
        verseEnd: num3 && num2 && num3 >= num2 ? num3 : undefined,
        label: formatBibleRefLabel({
          bookName: book.name,
          chapter: num1,
          verseStart: num2,
          verseEnd: num3 && num2 && num3 >= num2 ? num3 : undefined,
        }),
      };
    }
  }
  return null;
}

const DOCTRINAL_CAUTION_TERMS = [
  'predestinacao absoluta',
  'perda da salvacao',
  'data exata da volta de jesus',
  'apocrifo',
  'livro de enoque',
  'evangelho de tome',
  'purgatorio',
  'reencarnacao',
];

/**
 * Mandatory 7-Step Biblical & Quality Validation Pipeline:
 * 1. Existence of book and chapter (within BIBLE_BOOKS bounds).
 * 2. Alignment of prompt, answer, alternatives, and literal quote verification.
 * 3. Containment in Reading 365 scope (when Mode A scope is provided).
 * 4. Duplicate check against existing question bank.
 * 5. Clarity & non-ambiguity check.
 * 6. Doctrinal caution / non-controversial pastoral check.
 * 7. Final readiness for approval & publication.
 */
export function validateRoletaQuestion(
  question: Partial<RoletaQuestion>,
  existingQuestions: RoletaQuestion[],
  readingScope?: ResolvedReading365Scope | null
): RoletaValidationReport {
  const issues: RoletaValidationIssue[] = [];

  // Step 1: Book and chapter existence
  let step1BookChapter = true;
  const bookId = question.bibleRef?.bookId?.trim() || '';
  const chapter = Number(question.bibleRef?.chapter ?? 0);
  const bookMeta = BIBLE_BOOK_BY_ID[bookId] ?? (question.bibleRef?.bookName ? findBibleBook(question.bibleRef.bookName) : null);

  if (!bookMeta) {
    step1BookChapter = false;
    issues.push({
      code: 'INVALID_BOOK',
      severity: 'error',
      message: `Livro bíblico não reconhecido (${question.bibleRef?.bookName || bookId || 'vazio'}).`,
    });
  } else if (!Number.isInteger(chapter) || chapter < 1 || chapter > bookMeta.chaptersCount) {
    step1BookChapter = false;
    issues.push({
      code: 'INVALID_CHAPTER',
      severity: 'error',
      message: `Capítulo inválido para ${bookMeta.name}: informado ${chapter}, mas o livro possui ${bookMeta.chaptersCount} capítulo(s).`,
    });
  }

  // Step 2: Prompt, answer, alternatives alignment, and quote check
  let step2AnswerAlignment = true;
  const prompt = (question.prompt ?? '').trim();
  const answer = (question.answer ?? '').trim();
  const explanation = (question.explanation ?? '').trim();

  if (prompt.length < 10 || answer.length < 1 || explanation.length < 8) {
    step2AnswerAlignment = false;
    issues.push({
      code: 'EMPTY_FIELDS',
      severity: 'error',
      message: 'Preencha enunciado (mín. 10 caracteres), resposta correta e breve explicação bíblica.',
    });
  }

  if (question.alternatives && question.alternatives.length > 0) {
    const hasBlankAlternative = question.alternatives.some((a) => !String(a ?? '').trim());
    const cleanAlts = question.alternatives.map((a) => String(a ?? '').trim()).filter(Boolean);
    if (hasBlankAlternative || cleanAlts.length < 2) {
      step2AnswerAlignment = false;
      issues.push({
        code: 'ALTERNATIVES_MISMATCH',
        severity: 'error',
        message: 'Informe pelo menos 2 alternativas preenchidas (sem opções em branco).',
      });
    }
    const normAnswer = normalizeCompareText(answer);
    const hasMatchingAlt = cleanAlts.some((alt) => {
      const normAlt = normalizeCompareText(alt);
      return normAlt === normAnswer || normAlt.includes(normAnswer) || normAnswer.includes(normAlt);
    });
    if (!hasMatchingAlt) {
      step2AnswerAlignment = false;
      issues.push({
        code: 'ALTERNATIVES_MISMATCH',
        severity: 'error',
        message: 'A resposta correta precisa corresponder a uma das alternativas cadastradas.',
      });
    }

    const uniqueAlts = new Set(cleanAlts.map(normalizeCompareText));
    if (uniqueAlts.size < cleanAlts.length) {
      step2AnswerAlignment = false;
      issues.push({
        code: 'ALTERNATIVES_MISMATCH',
        severity: 'error',
        message: 'Existem alternativas duplicadas na pergunta.',
      });
    }
  }

  // Check if prompt quotes long literal scripture without providing a verse number
  const quoteMatch = /[“"]([^”"]{28,})[”"]/.exec(prompt);
  if (quoteMatch && !question.bibleRef?.verseStart) {
    issues.push({
      code: 'FABRICATED_QUOTE_RISK',
      severity: 'warning',
      message: 'A pergunta contém citação literal entre aspas sem indicação de versículo. Confira o texto exato na ARA.',
    });
  }

  // Step 3: Reading 365 scope containment (if Mode A scope provided)
  let step3ReadingScope = true;
  if (readingScope && bookMeta && step1BookChapter) {
    const key = `${bookMeta.id}:${chapter}`;
    if (!readingScope.allowedChapterKeys.has(key)) {
      step3ReadingScope = false;
      issues.push({
        code: 'OUTSIDE_READING_SCOPE',
        severity: 'error',
        message: `Referência ${bookMeta.name} ${chapter} está fora do período selecionado (${readingScope.label}).`,
      });
    }
  }

  // Step 4: Duplicate detection against existing bank
  let step4NoDuplicates = true;
  const normPrompt = normalizeCompareText(prompt);
  if (normPrompt.length >= 10) {
    for (const other of existingQuestions) {
      if (other.id === question.id) continue;
      const otherNorm = normalizeCompareText(other.prompt);
      const similarity = tokenJaccardSimilarity(normPrompt, otherNorm);
      if (otherNorm === normPrompt || similarity >= 0.85) {
        step4NoDuplicates = false;
        issues.push({
          code: 'DUPLICATE_QUESTION',
          severity: 'error',
          message: `Pergunta duplicada ou muito semelhante já cadastrada: "${other.prompt.slice(0, 72)}..."`,
        });
        break;
      }
    }
  }

  // Step 5: Clarity & ambiguity
  let step5Clarity = true;
  if (prompt.length > 0 && prompt.length < 16) {
    step5Clarity = false;
    issues.push({
      code: 'AMBIGUOUS_PROMPT',
      severity: 'warning',
      message: 'Enunciado muito curto; considere dar mais clareza para leitura em voz alta.',
    });
  }
  if (prompt.length > 0 && !/[?:.…]$/.test(prompt)) {
    issues.push({
      code: 'AMBIGUOUS_PROMPT',
      severity: 'warning',
      message: 'Recomendado finalizar o enunciado com ponto de interrogação ou pontuação clara.',
    });
  }

  // Step 6: Doctrinal caution / pastoral harmony
  let step6DoctrinalCaution = true;
  const combinedNorm = normalizeCompareText(`${prompt} ${answer} ${explanation}`);
  for (const term of DOCTRINAL_CAUTION_TERMS) {
    if (combinedNorm.includes(term)) {
      step6DoctrinalCaution = false;
      issues.push({
        code: 'CONTROVERSIAL_TOPIC',
        severity: 'warning',
        message: `Atenção pastoral: tema sensível ou extrabíblico detectado ("${term}"). Revise antes de publicar.`,
      });
      break;
    }
  }

  const hasError = issues.some((i) => i.severity === 'error');
  const step7ReviewReady = !hasError;

  return {
    valid: !hasError,
    canPublish: step7ReviewReady,
    issues,
    stepResults: {
      step1BookChapter,
      step2AnswerAlignment,
      step3ReadingScope,
      step4NoDuplicates,
      step5Clarity,
      step6DoctrinalCaution,
      step7ReviewReady,
    },
  };
}
