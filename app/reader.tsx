import { randomUUID } from 'expo-crypto';
import { useKeepAwake } from 'expo-keep-awake';
import { Redirect, router, Stack } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, View } from 'react-native';
import type { PdfRef } from 'react-native-pdf';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Box } from '@/components/Box';
import { Button } from '@/components/Button';
import { explain } from '@/components/explain';
import { Problem } from '@/components/Field';
import { PdfPages } from '@/components/PdfPages';
import { Screen } from '@/components/Screen';
import { Txt } from '@/components/Txt';
import { useToday } from '@/components/useToday';
import { localDate, localTimestamp } from '@/data/clock';
import { saveTextZoom } from '@/data/books';
import { pdfUri } from '@/data/files';
import { syncReminders } from '@/data/notify';
import { logPage, type Reading } from '@/data/plans';
import { count, pageRange } from '@/domain/words';
import { minTouch, radius, space } from '@/theme/theme';
import { useColors } from '@/theme/useColors';

/** Steps for the text size. 1 shows the whole page. */
const ZOOMS = [1, 1.1, 1.2, 1.3, 1.4, 1.5];

export default function Reader() {
  const { loaded } = useToday();
  // Keep the book that was open at the start. Later loads only matter to the other screens.
  const [start, setStart] = useState<Reading | null>(null);
  if (!start) {
    if (!loaded) return <Screen />;
    const { today } = loaded;
    if (today.kind === 'noBook' || today.kind === 'noPlan' || today.kind === 'finished' || !today.book.filePath) {
      return <Redirect href="/" />;
    }
    setStart(today);
    return <Screen />;
  }
  return <Pages start={start} uri={pdfUri(start.book.filePath!)} />;
}

function Pages({ start, uri }: { start: Reading; uri: string }) {
  useKeepAwake(); // A page takes longer to read than the phone waits before it turns the screen off.
  const db = useSQLiteContext();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const pdf = useRef<PdfRef>(null);
  const { book } = start;

  const [firstShown] = useState(() => Math.min(start.plan.pageReached + 1, book.lastPage));
  const [page, setPage] = useState(firstShown);
  // A new text size opens the PDF again, on the page that was showing.
  const [view, setView] = useState({ zoom: book.textZoom, page: firstShown });
  const [unread, setUnread] = useState(start.plan.pageReached + 1);
  const [today, setToday] = useState(start);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [broken, setBroken] = useState(false);

  // The saved session that grows with each tap, and the reading time since the last tap. Nothing here is shown.
  const session = useRef<{ id: string; startedAt: string; date: string } | null>(null);
  const spent = useRef(0);
  const since = useRef(0);
  const lastSaved = useRef<string | null>(null);
  const closing = useRef(false);

  useEffect(() => {
    since.current = Date.now();
    const app = AppState.addEventListener('change', (state) => {
      // Time away from the app isn't reading time, so coming back starts a new session.
      if (state === 'background') {
        spent.current += Date.now() - since.current;
        syncReminders(db);
      } else if (state === 'active') {
        since.current = Date.now();
        session.current = null;
      }
    });
    return () => {
      app.remove();
      syncReminders(db);
    };
  }, [db]);

  const close = () => {
    if (closing.current) return;
    closing.current = true;
    if (lastSaved.current) router.replace({ pathname: '/done', params: { sessionId: lastSaved.current } });
    else if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  const shown = Math.min(page, book.lastPage);
  const isRead = shown < unread;

  /** Turning pages never counts. Only this does, for every page up to the one on screen. */
  const markRead = async () => {
    setSaving(true);
    const now = new Date();
    const date = localDate(now);
    if (session.current?.date !== date) {
      const started = new Date(since.current - spent.current);
      session.current = { id: randomUUID(), startedAt: localTimestamp(started), date };
    }
    const { id, startedAt } = session.current!;
    try {
      const after = await logPage(db, { id, planId: start.plan.id, toPage: shown, startedAt, endedAt: localTimestamp(now) }, date);
      lastSaved.current = id;
      spent.current = 0;
      since.current = now.getTime();
      setProblem(null);
      if (after.kind === 'noBook' || after.kind === 'noPlan') return;
      setToday(after);
      setUnread(shown + 1);
      if (after.kind === 'finished' || (today.kind === 'goal' && after.kind === 'done')) {
        syncReminders(db); // Stops tonight's evening reminder.
        close();
        return;
      }
      pdf.current?.setPage(shown + 1);
    } catch (e) {
      setProblem(explain(e));
    }
    setSaving(false);
  };

  const at = ZOOMS.findLastIndex((z) => z <= view.zoom);
  const smaller = ZOOMS[at - 1];
  const bigger = ZOOMS[at + 1];
  const resize = (zoom: number) => {
    setView({ zoom, page: shown });
    saveTextZoom(db, book.id, zoom).catch(console.error); // Only a preference, so the reading goes on without it.
  };

  const left = today.goalLeft?.pages;
  const pages = pageRange({ fromPage: unread, toPage: shown }).toLowerCase();
  const markTitle = shown < book.firstPage ? 'Before your first page'
    : isRead ? `Page ${shown} is read`
    : `Mark ${pages} as read`;

  return (
    <View style={[styles.screen, { backgroundColor: colors.app, paddingTop: insets.top + space.gap, paddingBottom: Math.max(insets.bottom, space.screen) }]}>
      {/* Swiping from the left edge would close the book instead of turning the page. */}
      <Stack.Screen options={{ gestureEnabled: false }} />
      <View style={styles.top}>
        <Button kind="link" title="Stop" onPress={close} />
        <View style={[styles.pill, { backgroundColor: colors.soft }]}>
          <Txt kind="label" accessibilityLiveRegion="polite">
            {left === undefined ? 'Reading ahead' : `${count(left, 'page')} left today`}
          </Txt>
        </View>
      </View>
      {broken ? (
        <View style={styles.fill}>
          <Box alert>
            <Txt kind="section" accessibilityRole="header">This PDF won’t open</Txt>
            <Txt>Your plan and pages are safe. You can read another copy and type the page you reached.</Txt>
            <Button title="Type my page" onPress={() => router.replace('/log')} />
          </Box>
        </View>
      ) : (
        <>
          <View style={[styles.fill, styles.page, { borderColor: colors.line }]}>
            <PdfPages ref={pdf} uri={uri} page={view.page} zoom={view.zoom} style={styles.fill} onPage={setPage} onProblem={() => setBroken(true)} />
          </View>
          <Problem message={problem} />
          <View style={styles.size}>
            <SizeButton title="A−" label="Smaller text" zoom={smaller} onPick={resize} />
            <Txt kind="small" color="mute">Page {shown} of {book.lastPage}</Txt>
            <SizeButton title="A+" label="Bigger text" zoom={bigger} onPick={resize} />
          </View>
          <View style={styles.buttons}>
            <View style={styles.half}>
              <Button kind="soft" title="Previous" disabled={page <= 1} onPress={() => pdf.current?.setPage(page - 1)} />
            </View>
            <View style={styles.half}>
              <Button kind="soft" title="Next" disabled={page >= book.lastPage} onPress={() => pdf.current?.setPage(page + 1)} />
            </View>
          </View>
          <Button title={markTitle} disabled={isRead || saving} onPress={markRead} />
        </>
      )}
    </View>
  );
}

function SizeButton({ title, label, zoom, onPick }: { title: string; label: string; zoom: number | undefined; onPick: (zoom: number) => void }) {
  const colors = useColors();
  const off = zoom === undefined;
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: off }}
      disabled={off} onPress={() => { if (!off) onPick(zoom); }}
      style={({ pressed }) => [styles.sizeButton, { backgroundColor: colors.soft, opacity: off ? 0.4 : pressed ? 0.7 : 1 }]}
    >
      <Txt kind="button" maxFontSizeMultiplier={1.2}>{title}</Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: space.screen, gap: 12 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  pill: { borderRadius: radius.pill, paddingVertical: 6, paddingHorizontal: 12 },
  fill: { flex: 1 },
  page: { borderWidth: 1, borderRadius: radius.page, overflow: 'hidden' },
  size: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sizeButton: { width: 64, height: minTouch, borderRadius: radius.button, alignItems: 'center', justifyContent: 'center' },
  buttons: { flexDirection: 'row', gap: 10 },
  half: { flex: 1 },
});
