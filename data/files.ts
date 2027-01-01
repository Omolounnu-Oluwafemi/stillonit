// The reader's PDFs, in the app's own storage. The database keeps only the name, because the full path
// changes when the app is updated.
import { randomUUID } from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';

const folder = () => new Directory(Paths.document, 'books');

/** Copy a picked PDF into the app. Returns what to save as the book's file path. */
export async function keepPdf(uri: string): Promise<string> {
  folder().create({ intermediates: true, idempotent: true });
  const name = `${randomUUID()}.pdf`;
  await new File(uri).copy(new File(folder(), name));
  return name;
}

export const pdfUri = (name: string) => new File(folder(), name).uri;

/** For a copy that never became a book. */
export function dropPdf(name: string): void {
  const file = new File(folder(), name);
  if (file.exists) file.delete();
}
