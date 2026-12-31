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

/** Save a book and its chapters. Returns the book id. */
export async function addBook(db: Db, input: NewBook): Promise<string> {
  const { firstPage, lastPage, pageCount = lastPage, chapters = [] } = input;
  const title = input.title.trim();
  check(title !== '', 'Add a title');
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
  const ends = chapterEnds({ firstPage, lastPage, chapters });

  const id = randomUUID();
  await inTurn(db, async () => {
    await db.runAsync(
      `INSERT INTO books (id, title, author, page_count, first_page, last_page, file_path, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'new')`,
      [id, title, input.author?.trim() || null, pageCount, firstPage, lastPage, input.filePath ?? null],
    );
    for (const [i, c] of chapters.entries()) {
      await db.runAsync(
        'INSERT INTO chapters (id, book_id, title, start_page, end_page) VALUES (?, ?, ?, ?, ?)',
        [randomUUID(), id, c.title, c.startPage, ends[i]],
      );
    }
  });
  return id;
}
