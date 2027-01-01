import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Box } from '@/components/Box';
import { Button } from '@/components/Button';
import { explain } from '@/components/explain';
import { Input, Problem } from '@/components/Field';
import { Screen } from '@/components/Screen';
import { Txt } from '@/components/Txt';
import { checkBook } from '@/data/books';
import { chaptersBetween, skippedPages } from '@/domain/contents';
import { pagesIn } from '@/domain/days';
import type { Chapter } from '@/domain/plan';
import { count } from '@/domain/words';
import { useColors } from '@/theme/useColors';

const SHOWN = 4;
const toPage = (text: string) => (text.trim() === '' ? NaN : Number(text));

/** What the PDF says about itself. The reader only corrects mistakes. */
export default function BookFound() {
  const colors = useColors();
  const params = useLocalSearchParams<{
    uri: string; title: string; pageCount: string; first: string; last: string; chapters: string;
  }>();
  const pageCount = Number(params.pageCount);
  const [found] = useState<Chapter[]>(() => JSON.parse(params.chapters));
  const [title, setTitle] = useState(params.title);
  const [first, setFirst] = useState(params.first);
  const [last, setLast] = useState(params.last);
  const [problem, setProblem] = useState<string | null>(null);

  const firstPage = toPage(first);
  const lastPage = toPage(last);
  const pages = pagesIn({ fromPage: firstPage, toPage: lastPage });
  const fits = pages > 0 && firstPage >= 1 && lastPage <= pageCount;
  const chapters = fits ? chaptersBetween(found, firstPage, lastPage) : [];
  const skipped = fits ? skippedPages(firstPage, lastPage, pageCount) : null;
  const unchanged = first === params.first && last === params.last;

  const change = (set: (text: string) => void) => (text: string) => {
    set(text);
    setProblem(null);
  };

  const next = () => {
    try {
      checkBook({ title, firstPage, lastPage, pageCount, chapters });
      setProblem(null);
      router.push({
        pathname: '/set-plan',
        params: { uri: params.uri, title: title.trim(), first, last, pageCount, chapters: JSON.stringify(chapters) },
      });
    } catch (e) {
      setProblem(explain(e));
    }
  };

  return (
    <Screen
      title="Is this right?"
      footer={<><Problem message={problem} /><Button title="Looks right" onPress={next} /></>}
    >
      <Input label="Title" value={title} onChangeText={change(setTitle)} autoCapitalize="words" maxLength={200} />
      <View style={styles.row}>
        <View style={styles.half}>
          <Input label="First page to read" value={first} onChangeText={change(setFirst)} keyboardType="number-pad" maxLength={5} />
        </View>
        <View style={styles.half}>
          <Input label="Last page to read" value={last} onChangeText={change(setLast)} keyboardType="number-pad" maxLength={5} />
        </View>
      </View>
      <Box>
        {fits && <Txt kind="button">{count(pages, 'page')} to read</Txt>}
        {skipped !== null && (
          <Txt kind="small" color="mute">
            {`We skipped ${skipped}.${unchanged ? ' They look like covers, sources or adverts.' : ''}`}
          </Txt>
        )}
        <Txt kind="small" color="mute">
          {found.length === 0 ? 'This PDF has no chapter list, so check both pages yourself. ' : ''}
          Pages are counted from the start of the PDF, so they can differ from the printed numbers.
        </Txt>
      </Box>
      {chapters.length > 0 && (
        <View>
          <Txt kind="section" accessibilityRole="header">{count(chapters.length, 'chapter')} found</Txt>
          {chapters.slice(0, SHOWN).map((c) => (
            <View key={c.startPage} style={[styles.chapter, { borderBottomColor: colors.line }]}>
              <Txt style={styles.name}>{c.title}</Txt>
              <Txt color="mute">Page {c.startPage}</Txt>
            </View>
          ))}
          {chapters.length > SHOWN && (
            <Txt kind="small" color="mute" style={styles.more}>And {chapters.length - SHOWN} more</Txt>
          )}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10 },
  half: { flex: 1 },
  chapter: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 10, borderBottomWidth: 1 },
  name: { flex: 1 },
  more: { marginTop: 10 },
});
