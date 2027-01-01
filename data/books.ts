import { randomUUID } from 'expo-crypto';
import { chapterEnds, type Chapter } from '../domain/plan';
import { inTurn, type Db } from './db';
import { check } from './errors';

export type NewBook = {
  title: string;
  author?: string | null;
  firstPage: number;
  lastPage: number;
  /** Every page in the file. Left out when the reader types the pages by hand. */
  pageCount?: number;
  chapters?: Chapter[];
  filePath?: string | null;
};

/** Throws an InputError when the details can't be right. */
export function checkBook(input: NewBook): void {
  const { firstPage, lastPage, pageCount = lastPage, chapters = [] } = input;
  check(input.title.trim() !== '', 'Add a title');
  check(Number.isInteger(firstPage) && firstPage >= 1, 'The first page must be 1 or more');
  check(Number.isInteger(lastPage) && lastPage >= firstPage, `The last page must be ${firstPage} or more`);
  check(Number.isInteger(pageCount) && pageCount >= lastPage, `This book has only ${pageCount} pages`);
  chapters.forEach((c, i) => {
    const earliest = i === 0 ? firstPage : chapters[i - 1].startPage + 1;
    check(
      Number.isInteger(c.startPage) && c.startPage >= earliest && c.startPage <= lastPage,
      `Check the start page of “${c.title}”`,
    );
  });
}

/** Save a book and its chapters. Returns the book id. */
export const addBook = (db: Db, input: NewBook): Promise<string> => inTurn(db, () => insertBook(db, input));

/** The same, for use inside a task that is already in turn. */
export async function insertBook(db: Db, input: NewBook): Promise<string> {
  checkBook(input);
  const { firstPage, lastPage, pageCount = lastPage, chapters = [] } = input;
  const ends = chapterEnds({ firstPage, lastPage, chapters });
  const id = randomUUID();
  await db.runAsync(
    `INSERT INTO books (id, title, author, page_count, first_page, last_page, file_path, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'new')`,
    [id, input.title.trim(), input.author?.trim() || null, pageCount, firstPage, lastPage, input.filePath ?? null],
  );
  for (const [i, c] of chapters.entries()) {
    await db.runAsync(
      'INSERT INTO chapters (id, book_id, title, start_page, end_page) VALUES (?, ?, ?, ?, ?)',
      [randomUUID(), id, c.title, c.startPage, ends[i]],
    );
  }
  return id;
}

/** 1 shows the whole width of the page. 1.3 shows it 30% bigger. */
export const saveTextZoom = (db: Db, bookId: string, zoom: number): Promise<void> =>
  inTurn(db, async () => { await db.runAsync('UPDATE books SET text_zoom = ? WHERE id = ?', [zoom, bookId]); });
