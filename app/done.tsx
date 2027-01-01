import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Button } from '@/components/Button';
import { Celebration, FallingPetals } from '@/components/Celebration';
import { explain } from '@/components/explain';
import { Input, Problem } from '@/components/Field';
import { GoalCard } from '@/components/GoalCard';
import { goHome } from '@/components/goHome';
import { RankRow } from '@/components/RankRow';
import { Screen } from '@/components/Screen';
import { useToday } from '@/components/useToday';
import { localDate } from '@/data/clock';
import { getSessionPoints } from '@/data/habit';
import { syncReminders } from '@/data/notify';
import { saveNote, undoSession } from '@/data/plans';
import { count } from '@/domain/words';

/** After a session. A new rank gets its own screen when this one closes, so a wrong page can be undone first. */
export default function Done() {
  const db = useSQLiteContext();
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  const { loaded } = useToday();
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [points, setPoints] = useState<number | null>(null);

  useEffect(() => {
    getSessionPoints(db, sessionId).then(setPoints, (e) => setProblem(explain(e)));
  }, [db, sessionId]);

  if (!loaded || (points === null && !problem)) return <Screen />;
  const { today } = loaded;
  if (today.kind === 'noBook' || today.kind === 'noPlan') return <Redirect href="/" />;

  const title = today.kind === 'finished' ? 'You finished the book' : today.kind === 'done' ? 'Goal met' : 'Page saved';
  const line = today.goalLeft
    ? `Now on page ${today.plan.pageReached}. ${count(today.goalLeft.pages, 'page')} left today.`
    : today.kind === 'finished' ? `You read all the way to page ${today.plan.pageReached}.`
    : today.habit.streak > 0 ? `Still on it. ${today.habit.streak}-day streak, now on page ${today.plan.pageReached}`
    : `Still on it. Now on page ${today.plan.pageReached}.`;

  const save = async () => {
    setSaving(true);
    try {
      if (note.trim() !== '') await saveNote(db, sessionId, note);
      goHome();
    } catch (e) {
      setProblem(explain(e));
      setSaving(false);
    }
  };

  const undo = async () => {
    setSaving(true);
    try {
      await undoSession(db, sessionId, localDate());
      syncReminders(db);
      router.replace('/log');
    } catch (e) {
      setProblem(explain(e));
      setSaving(false);
    }
  };

  const celebrate = today.kind === 'done' || today.kind === 'finished';

  return (
    <View style={{ flex: 1 }}>
      <Screen
        footer={
          <>
            <Button title="Save and close" onPress={save} disabled={saving} />
            <Button kind="link" centred title="Skip" onPress={goHome} />
          </>
        }
      >
        {celebrate ? <Celebration title={title} points={points ?? 0} line={line} />
          : <GoalCard title={title} number={points ? `+${points}` : undefined} unit={points === 1 ? 'point' : 'points'} compact line={line} />}
        <RankRow habit={today.habit} />
        <Input label="What is one thing you want to remember?" value={note} onChangeText={setNote} maxLength={500} />
        <Button kind="link" title="Wrong page? Undo" onPress={undo} disabled={saving} />
        <Problem message={problem} />
      </Screen>
      {celebrate && <FallingPetals />}
    </View>
  );
}
