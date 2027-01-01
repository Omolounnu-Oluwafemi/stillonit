// Works out which pages of a PDF are the book itself, from the PDF's own chapter list.
import type { Chapter } from './plan';

/** One line of the PDF's chapter list. Pages count from 1. */
export type OutlineEntry = { title: string; page: number; children: OutlineEntry[] };
export type BookPages = { firstPage: number; lastPage: number; chapters: Chapter[] };

const FRONT = /^(front |book |inside )?cover( page| image)?$|^(half[- ]?)?title( page)?$|^copyright|^dedication|^(table of )?contents$|^praise (for|from)|^(list|table) of (figures|tables|illustrations|maps)|^(acknowledge?ments?|credits|imprint|colophon)$/i;
const BACK = /^(chapter )?(end ?)?notes?( and sources| to (the )?chapters)?$|^sources?( and notes)?$|^references$|^(selected |select )?bibliography$|^works cited$|^further reading$|^index$|^about the (authors?|publisher)|^(also|other (books|titles)|more( books)?|books) (by|from)\b|^back cover$|^an? (excerpt|sample|preview)\b|^(excerpt|sample|preview|bonus (chapter|excerpt))\b|^advert|^newsletter/i;
const PART = /^(part|section|book|unit|volume)\s+([ivxlc]+|\d+|one|two|three|four|five|six|seven|eight|nine|ten)\b/i;

const isExtra = (title: string) => FRONT.test(title) || BACK.test(title);

/** Use the chapters inside "Part One", and skip a single line that holds the whole list. */
function chapterLines(entries: OutlineEntry[]): OutlineEntry[] {
  if (entries.length === 1 && entries[0].children.length > 1) return chapterLines(entries[0].children);
  return entries.flatMap((e) => (PART.test(e.title) && e.children.length > 0 ? chapterLines(e.children) : [e]));
}

/**
 * Leave out covers, sources, adverts and samples at both ends. Without a chapter list, every page counts.
 * It can be wrong, so the reader always checks the result.
 */
export function bookPages(pageCount: number, outline: OutlineEntry[]): BookPages {
  const lines = chapterLines(outline)
    .map((e) => ({ title: e.title.replace(/\s+/g, ' ').trim(), page: e.page }))
    .filter((e) => e.title !== '' && Number.isInteger(e.page) && e.page >= 1 && e.page <= pageCount)
    .sort((a, b) => a.page - b.page);

  const first = lines.findIndex((e) => !isExtra(e.title));
  if (first === -1) return { firstPage: 1, lastPage: pageCount, chapters: [] };

  // The first sources, index or advert in the second half ends the book, even if a sample of another book follows.
  let end = lines.findIndex((e, i) => i > first && BACK.test(e.title) && e.page > pageCount / 2);
  if (end === -1) end = lines.length;
  while (isExtra(lines[end - 1].title)) end--;

  const firstPage = lines[first].page;
  const lastPage = Math.max(firstPage, (lines[end]?.page ?? pageCount + 1) - 1);
  const chapters: Chapter[] = [];
  for (const { title, page } of lines.slice(first, end)) {
    // Two chapters can't start on the same page, and a plan can't stop between them anyway.
    if (!isExtra(title) && page <= lastPage && page !== chapters.at(-1)?.startPage) chapters.push({ title, startPage: page });
  }
  return { firstPage, lastPage, chapters };
}

/** The chapters that are still inside the book after the reader corrects its first or last page. */
export function chaptersBetween(chapters: Chapter[], firstPage: number, lastPage: number): Chapter[] {
  return chapters.flatMap((c, i) => {
    if (c.startPage > lastPage) return [];
    if (c.startPage >= firstPage) return [c];
    // The reader starts in the middle of this chapter.
    const next = chapters[i + 1];
    return !next || next.startPage > firstPage ? [{ ...c, startPage: firstPage }] : [];
  });
}

/** A first guess at the title. The file name is all we have. */
export const titleFromFile = (name: string) => name.replace(/\.pdf$/i, '').replace(/[_\s]+/g, ' ').trim();

/** Pages 1–13 and 289–349, or null when nothing was skipped. */
export function skippedPages(firstPage: number, lastPage: number, pageCount: number): string | null {
  const range = (a: number, b: number) => (a === b ? `${a}` : `${a}–${b}`);
  const parts = [
    ...(firstPage > 1 ? [range(1, firstPage - 1)] : []),
    ...(lastPage < pageCount ? [range(lastPage + 1, pageCount)] : []),
  ];
  if (parts.length === 0) return null;
  const one = parts.length === 1 && !parts[0].includes('–');
  return `${one ? 'page' : 'pages'} ${parts.join(' and ')}`;
}
