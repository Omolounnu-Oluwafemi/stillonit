import { randomUUID } from 'expo-crypto';
import { Redirect, router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Button } from '@/components/Button';
import { explain } from '@/components/explain';
import { Input, Problem } from '@/components/Field';
import { Screen } from '@/components/Screen';
import { Txt } from '@/components/Txt';
import { useToday } from '@/components/useToday';
import { localDate, localTimestamp } from '@/data/clock';
import { syncReminders } from '@/data/notify';
import { logPage } from '@/data/plans';

export default function Log() {
  const db = useSQLiteContext();
  const { loaded } = useToday();
  // One id for this visit, so a double tap can't save twice.
  const [sessionId] = useState(randomUUID);
  const [page, setPage] = useState('');
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  if (!loaded) return <Screen title="Which page did you reach?" />;
  const { today } = loaded;
  // While saving the last page, the book counts as finished before the next screen opens.
  if (today.kind === 'noBook' || today.kind === 'noPlan' || (today.kind === 'finished' && !saving)) return <Redirect href="/" />;
  const { book, plan, goalLeft } = today;

  const save = async () => {
    setSaving(true);
    const now = new Date();
    try {
      await logPage(db, {
        id: sessionId, planId: plan.id, toPage: page.trim() === '' ? NaN : Number(page),
        startedAt: null, endedAt: localTimestamp(now),
      }, localDate(now));
      syncReminders(db); // Stops tonight's evening reminder when the goal is met.
      router.replace({ pathname: '/done', params: { sessionId } });
    } catch (e) {
      setProblem(explain(e));
      setSaving(false);
    }
  };

  const where = plan.pageReached < book.firstPage
    ? `Your first page is ${book.firstPage}.`
    : `You were on page ${plan.pageReached}.`;

  return (
    <Screen title="Which page did you reach?">
      <Txt>{goalLeft ? `${where} Today’s goal is page ${goalLeft.toPage}.` : where}</Txt>
      <Input label="Page" big autoFocus value={page} onChangeText={(text) => { setPage(text); setProblem(null); }} keyboardType="number-pad" maxLength={5} />
      <Problem message={problem} />
      <Button title="Save" onPress={save} disabled={saving} />
    </Screen>
  );
}
