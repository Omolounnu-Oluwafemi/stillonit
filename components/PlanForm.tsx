import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { localDate, localTime, toDate } from '@/data/clock';
import type { PlanPreview } from '@/domain/days';
import { finishAfterMonths, type Weekdays } from '@/domain/plan';
import { count, fullDate, range, SHORT_DAYS, shortDate } from '@/domain/words';
import { Button } from './Button';
import { Choice } from './Choice';
import { explain } from './explain';
import { Labelled, Problem } from './Field';
import { GoalCard } from './GoalCard';
import { PickerField } from './PickerField';
import { Screen } from './Screen';

const FINISHES = ['1 month', '2 months', 'Pick a date'] as const;
type Finish = (typeof FINISHES)[number];

export type PlanChoices = { startDate: string; finishDate: string; weekdays: Weekdays; reminderTime: string };

type Props = {
  today: string;
  initial: PlanChoices & { finish: Finish };
  /** Only a new plan can choose its start date. */
  isNew: boolean;
  /** Null when there are too few reading days. */
  preview: (choices: PlanChoices) => (PlanPreview & { keepsToday?: boolean }) | null;
  action: string;
  onSave: (choices: PlanChoices) => Promise<void>;
};

/** The SetPlan drawing. Used to make a plan and to change one. */
export function PlanForm({ today, initial, isNew, preview, action, onSave }: Props) {
  const [startDate, setStartDate] = useState(initial.startDate);
  const [finish, setFinish] = useState<Finish>(initial.finish);
  const [picked, setPicked] = useState(initial.finishDate);
  const [weekdays, setWeekdays] = useState(initial.weekdays);
  const [reminderTime, setReminderTime] = useState(initial.reminderTime);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const finishDate =
    finish === '1 month' ? finishAfterMonths(startDate, 1)
    : finish === '2 months' ? finishAfterMonths(startDate, 2)
    : picked > startDate ? picked : startDate;
  const choices = { startDate, finishDate, weekdays, reminderTime };
  const numbers = preview(choices);

  const save = async () => {
    setSaving(true);
    try {
      await onSave(choices);
    } catch (e) {
      setProblem(explain(e));
      setSaving(false);
    }
  };

  return (
    <Screen title="When do you want to finish?">
      {isNew && (
        <PickerField
          label="Start on" mode="date" value={toDate(startDate)} text={fullDate(startDate)} minimum={toDate(today)}
          onChange={(d) => setStartDate(localDate(d))}
        />
      )}
      <Labelled label="Finish in">
        <View style={styles.row} accessibilityRole="radiogroup">
          {FINISHES.map((f) => (
            <Choice key={f} role="radio" title={f} selected={finish === f} onPress={() => setFinish(f)} />
          ))}
        </View>
      </Labelled>
      {finish === 'Pick a date' && (
        <PickerField
          label="Finish by" mode="date" value={toDate(finishDate)} text={fullDate(finishDate)} minimum={toDate(startDate)}
          onChange={(d) => setPicked(localDate(d))}
        />
      )}
      <Labelled label="Reading days">
        <View style={styles.row}>
          {SHORT_DAYS.map((name, i) => (
            <Choice
              key={name} role="checkbox" small title={name} selected={weekdays[i]}
              onPress={() => setWeekdays(weekdays.map((on, j) => (j === i ? !on : on)) as unknown as Weekdays)}
            />
          ))}
        </View>
      </Labelled>
      <PickerField
        label="Remind me at" mode="time" value={toDate(today, reminderTime)}
        text={toDate(today, reminderTime).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
        onChange={(d) => setReminderTime(localTime(d))}
      />
      <Problem message={problem} />
      {numbers ? (
        <GoalCard
          compact bookmark={false}
          number={range(numbers.fewest, numbers.most)}
          unit={numbers.most === 1 ? 'page a day' : 'pages a day'}
          line={`About ${count(numbers.minutes, 'minute')} on each of ${count(numbers.readingDays, 'reading day')}. `
            + `Finish by ${shortDate(finishDate)}.${numbers.keepsToday ? ' Today’s goal stays the same.' : ''}`}
        >
          <Button kind="dark" title={action} onPress={save} disabled={saving} />
        </GoalCard>
      ) : (
        <GoalCard compact bookmark={false} number="0" unit="days to read" line="Pick a later finish date or more reading days." />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', gap: 6 } });
