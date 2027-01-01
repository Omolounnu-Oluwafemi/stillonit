import { describe, expect, it } from 'vitest';
import { bookPages, chaptersBetween, skippedPages, titleFromFile, type OutlineEntry } from './contents';

const line = (title: string, page: number, children: OutlineEntry[] = []): OutlineEntry => ({ title, page, children });
const starts = [14, 17, 44, 76, 105, 134, 165, 191, 218, 246, 271];
const firstBook = [
  line('Cover', 1), line('Title Page', 3), line('Copyright', 4), line('Contents', 11), line('Acknowledgments', 12),
  line('Preface', 14), ...starts.slice(1).map((p, i) => line(`Chapter ${i + 1}`, p)),
  line('Sources', 289), line('About the Author', 300), line('Excerpt from another book', 310), line('Chapter One', 312),
];

describe('finding the book inside the PDF', () => {
  it('the first book in the PRD: pages 14 to 288 of 349, 11 chapters', () => {
    const found = bookPages(349, firstBook);
    expect(found).toMatchObject({ firstPage: 14, lastPage: 288 });
    expect(found.chapters.map((c) => c.startPage)).toEqual(starts);
    expect(found.chapters[0].title).toBe('Preface');
  });

  it('uses the chapters inside parts, and looks inside a single top line', () => {
    const parts = [
      line('Cover', 1),
      line('Part One: The Call', 5, [line('Wake up', 7, [line('A section', 9)]), line('Get going', 20)]),
      line('Part II', 40, [line('Keep going', 42)]),
      line('Index', 90),
    ];
    for (const outline of [parts, [line('The Book', 1, parts)]]) {
      expect(bookPages(100, outline)).toEqual({
        firstPage: 7, lastPage: 89,
        chapters: [{ title: 'Wake up', startPage: 7 }, { title: 'Get going', startPage: 20 }, { title: 'Keep going', startPage: 42 }],
      });
    }
  });

  it('counts every page without a useful chapter list', () => {
    const all = { firstPage: 1, lastPage: 50, chapters: [] };
    expect(bookPages(50, [])).toEqual(all);
    expect(bookPages(50, [line('Cover', 1), line('Index', 48)])).toEqual(all);
    expect(bookPages(50, [line('Lost', 9e18), line('No page', NaN), line('  ', 4)])).toEqual(all);
  });

  it('keeps going to the last page when nothing follows the last chapter', () => {
    expect(bookPages(80, [line('One', 1), line('Two', 30)]).lastPage).toBe(80);
  });

  it('copes with lines out of order or on the same page', () => {
    expect(bookPages(80, [line('Two', 30), line('One', 5), line('Also two', 30)]).chapters)
      .toEqual([{ title: 'One', startPage: 5 }, { title: 'Two', startPage: 30 }]);
  });

  it('does not mistake real chapters for extras', () => {
    const names = ['Cover Me', 'Notes from Underground', 'The Index of Hope', 'Sources of Strength', 'Contents Under Pressure', 'Booked'];
    const found = bookPages(100, names.map((n, i) => line(n, 1 + i * 15)));
    expect(found.chapters.map((c) => c.title)).toEqual(names);
  });
});

describe('after the reader corrects the pages', () => {
  const chapters = [{ title: 'A', startPage: 10 }, { title: 'B', startPage: 20 }, { title: 'C', startPage: 30 }];
  it('keeps the chapters inside the book', () => {
    expect(chaptersBetween(chapters, 10, 40)).toEqual(chapters);
    expect(chaptersBetween(chapters, 1, 25)).toEqual(chapters.slice(0, 2));
    expect(chaptersBetween(chapters, 15, 40)).toEqual([{ title: 'A', startPage: 15 }, ...chapters.slice(1)]);
    expect(chaptersBetween(chapters, 20, 40)).toEqual(chapters.slice(1));
    expect(chaptersBetween(chapters, 35, 40)).toEqual([{ title: 'C', startPage: 35 }]);
  });
  it('says which pages were skipped', () => {
    expect(skippedPages(14, 288, 349)).toBe('pages 1–13 and 289–349');
    expect(skippedPages(2, 50, 50)).toBe('page 1');
    expect(skippedPages(1, 50, 50)).toBeNull();
  });
  it('guesses a title from the file name', () => {
    expect(titleFromFile('My_Great__Book.PDF')).toBe('My Great Book');
  });
});
