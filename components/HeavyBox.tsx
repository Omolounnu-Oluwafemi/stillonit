import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { localDate } from '@/data/clock';
import { syncReminders } from '@/data/notify';
import { changePlan, keepDate, type Reading } from '@/data/plans';
import type { Weekdays } from '@/domain/plan';
import { count, shortDate } from '@/domain/words';
import { Box } from './Box';
import { Button } from './Button';
import { explain } from './explain';
import { Problem } from './Field';
import { Txt } from './Txt';

const EVERY_DAY: Weekdays = [true, true, true, true, true, true, true];

type Props = { heavy: NonNullable<Reading['heavy']>; plan: Reading['plan']; onDone: () => void };

/** Shown when the daily goal passes 1.5 times the one the reader planned. */
export function HeavyBox({ heavy, plan, onDone }: Props) {
  const db = useSQLiteContext();
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const choose = async (task: () => Promise<unknown>) => {
    setSaving(true);
    setProblem(null);
    try {
      await task();
      syncReminders(db);
      onDone();
    } catch (e) {
      setProblem(explain(e));
    }
    setSaving(false);
  };

  return (
    <Box alert>
      <Txt kind="section" accessibilityRole="header">This is getting heavy</Txt>
      <Txt>You now need {count(heavy.goalNow, 'page')} a day. You planned {heavy.firstGoal}.</Txt>
      <Problem message={problem} />
      <Button
        title={`Finish by ${shortDate(heavy.lighterFinish)} instead`} disabled={saving}
        onPress={() => choose(() => changePlan(db, plan.id, { finishDate: heavy.lighterFinish, answersHeavy: true }, localDate()))}
      />
      {!plan.weekdays.every(Boolean) && (
        <Button
          kind="plain" title="Read every day" disabled={saving}
          onPress={() => choose(() => changePlan(db, plan.id, { weekdays: EVERY_DAY, answersHeavy: true }, localDate()))}
        />
      )}
      <Button
        kind="plain" title="Keep my date" disabled={saving}
        onPress={() => choose(() => keepDate(db, plan.id, localDate()))}
      />
    </Box>
  );
}
