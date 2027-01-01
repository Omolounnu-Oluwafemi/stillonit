import * as DocumentPicker from 'expo-document-picker';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { canReadPdfs, PdfPages, type PdfProblem } from '@/components/PdfPages';
import { Screen } from '@/components/Screen';
import { Txt } from '@/components/Txt';
import { bookPages, titleFromFile, type OutlineEntry } from '@/domain/contents';
import { radius, size } from '@/theme/theme';
import { useColors } from '@/theme/useColors';

const MAX_BYTES = 50 * 1024 * 1024;

type Picked = { uri: string; name: string };

export default function AddBook() {
  const colors = useColors();
  const [picked, setPicked] = useState<Picked | null>(null);
  const [busy, setBusy] = useState(false);

  // Coming back to choose another PDF starts fresh.
  useFocusEffect(useCallback(() => () => { setPicked(null); setBusy(false); }, []));

  const fail = (reason: PdfProblem | 'tooBig') => router.push({ pathname: '/bad-pdf', params: { reason } });

  const pick = async () => {
    setBusy(true);
    try {
      const result = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true });
      if (result.canceled) return setBusy(false);
      const [file] = result.assets;
      if ((file.size ?? 0) > MAX_BYTES) return fail('tooBig');
      setPicked({ uri: file.uri, name: file.name }); // Opens it below, out of sight, to count the pages.
    } catch (e) {
      console.error(e);
      fail('damaged');
    }
  };

  const opened = ({ uri, name }: Picked, pageCount: number, outline: OutlineEntry[]) => {
    const found = bookPages(pageCount, outline);
    router.push({
      pathname: '/book-found',
      params: {
        uri, title: titleFromFile(name), pageCount, first: found.firstPage, last: found.lastPage,
        chapters: JSON.stringify(found.chapters),
      },
    });
  };

  return (
    <Screen title="What do you want to finish?">
      {canReadPdfs ? (
        <>
          <Txt>Add a PDF. StillOnIt finds the page count and chapters.</Txt>
          <Pressable
            accessibilityRole="button" accessibilityState={{ busy, disabled: busy }} disabled={busy} onPress={pick}
            style={({ pressed }) => [styles.pick, { borderColor: colors.blue, opacity: pressed ? 0.7 : 1 }]}
          >
            <Icon name="pdf" color={colors.blue} size={40} />
            <Txt kind="button" color="blue">{picked ? 'Opening your PDF…' : 'Choose a PDF'}</Txt>
            <Txt kind="small" color="mute">Up to 50 MB. Only you can see it.</Txt>
          </Pressable>
          <Txt kind="small" color="mute">Reading a paper copy? Add the PDF for the page count, or type the pages yourself.</Txt>
        </>
      ) : (
        <Txt>PDFs don’t open in Expo Go. Type the pages for now.</Txt>
      )}
      <Button kind="link" title="Type the pages myself" onPress={() => router.push('/type-pages')} />
      {picked && (
        <View style={styles.hidden} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <PdfPages
            uri={picked.uri} style={styles.fill}
            onOpen={(count, outline) => opened(picked, count, outline)} onProblem={fail}
          />
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  pick: {
    minHeight: size.pick, borderWidth: size.outline, borderStyle: 'dashed', borderRadius: radius.card,
    alignItems: 'center', justifyContent: 'center', gap: 6,
  },
  hidden: { position: 'absolute', width: 100, height: 100, opacity: 0 },
  fill: { flex: 1 },
});
