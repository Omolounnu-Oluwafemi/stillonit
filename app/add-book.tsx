import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '@/components/Button';
import { explain } from '@/components/explain';
import { Input, Problem } from '@/components/Field';
import { Screen } from '@/components/Screen';
import { Txt } from '@/components/Txt';
import { checkBook } from '@/data/books';
import { pagesIn } from '@/domain/days';
import { count } from '@/domain/words';
import { radius, space } from '@/theme/theme';
import { useColors } from '@/theme/useColors';

const toPage = (text: string) => (text.trim() === '' ? NaN : Number(text));

/** The PDF picker comes in step 4. Until then the reader types the pages. */
export default function AddBook() {
  const colors = useColors();
  const [title, setTitle] = useState('');
  const [first, setFirst] = useState('');
  const [last, setLast] = useState('');
  const [problem, setProblem] = useState<string | null>(null);

  const pages = pagesIn({ fromPage: toPage(first), toPage: toPage(last) });

  /** Typing again clears the last problem. */
  const change = (set: (text: string) => void) => (text: string) => {
    set(text);
    setProblem(null);
  };

  const next = () => {
    try {
      checkBook({ title, firstPage: toPage(first), lastPage: toPage(last) });
      setProblem(null);
      router.push({ pathname: '/set-plan', params: { title: title.trim(), first, last } });
    } catch (e) {
      setProblem(explain(e));
    }
  };

  return (
    <Screen title="What do you want to finish?" footer={<Button title="Next" onPress={next} />}>
      <Txt>Type the title and the pages you want to read.</Txt>
      <Input label="Title" value={title} onChangeText={change(setTitle)} autoCapitalize="words" maxLength={200} />
      <View style={styles.row}>
        <View style={styles.half}>
          <Input label="First page to read" value={first} onChangeText={change(setFirst)} keyboardType="number-pad" maxLength={5} />
        </View>
        <View style={styles.half}>
          <Input label="Last page to read" value={last} onChangeText={change(setLast)} keyboardType="number-pad" maxLength={5} />
        </View>
      </View>
      <Problem message={problem} />
      <View style={[styles.box, { backgroundColor: colors.soft }]}>
        {pages > 0 && <Txt kind="button">{count(pages, 'page')} to read</Txt>}
        <Txt kind="small" color="mute">
          Leave out the cover, the sources and any adverts. Start on the page where the reading starts.
        </Txt>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10 },
  half: { flex: 1 },
  box: { borderRadius: radius.box, padding: space.box, gap: 8 },
});
