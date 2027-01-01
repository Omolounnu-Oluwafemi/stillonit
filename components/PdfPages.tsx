import { isRunningInExpoGo } from 'expo';
import type { Ref } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import type { PdfProps, PdfRef } from 'react-native-pdf';
import type { OutlineEntry } from '@/domain/contents';

/** Expo Go doesn't contain the PDF reader, so the rest of the app must work there without it. */
export const canReadPdfs = !isRunningInExpoGo();
const Pdf: React.ComponentType<PdfProps & { ref?: Ref<PdfRef> }> | null =
  canReadPdfs ? require('react-native-pdf').default : null;

export type PdfProblem = 'password' | 'damaged';

type Props = {
  uri: string;
  ref?: Ref<PdfRef>;
  page?: number;
  /** 1 fits the width of the page. More than that lets the side margins slide out of view. */
  zoom?: number;
  style?: StyleProp<ViewStyle>;
  onOpen?: (pageCount: number, outline: OutlineEntry[]) => void;
  onPage?: (page: number) => void;
  onProblem: (problem: PdfProblem) => void;
};

type RawEntry = { title?: string; pageIdx?: number | string; children?: RawEntry[] };

/** The library counts from 0, and the iPhone sends numbers as text. */
const toOutline = (raw: unknown): OutlineEntry[] =>
  Array.isArray(raw)
    ? (raw as RawEntry[]).map((e) => ({ title: e.title ?? '', page: Number(e.pageIdx) + 1, children: toOutline(e.children) }))
    : [];

/** PDF pages, one at a time, swiped sideways. Two fingers or a double tap make the page bigger. */
export function PdfPages({ uri, ref, page, zoom = 1, style, onOpen, onPage, onProblem }: Props) {
  if (!Pdf) return null;
  return (
    <View style={[style, styles.window]}>
      <View style={{ flex: 1, width: `${zoom * 100}%`, marginLeft: `${(1 - zoom) * 50}%` }}>
        <Pdf
          // The library only measures the page when it opens, so a new size opens it again.
          key={zoom}
          ref={ref}
          source={{ uri }}
          page={page}
          horizontal
          enablePaging
          fitPolicy={0}
          maxScale={4}
          spacing={0}
          trustAllCerts={false}
          renderActivityIndicator={() => <></>}
          style={styles.pages}
          onLoadComplete={(count, _path, _size, contents) => onOpen?.(count, toOutline(contents))}
          onPageChanged={(now) => onPage?.(now)}
          onPressLink={() => { /* Web links in a book stay closed, so a tap by mistake doesn't end the reading. */ }}
          onError={(e) => {
            // The library sends the error as an Error or as plain text.
            const message = String((e as Error | null)?.message ?? e);
            onProblem(/password/i.test(message) ? 'password' : 'damaged');
          }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  window: { overflow: 'hidden' },
  pages: { flex: 1, backgroundColor: 'transparent' },
});
