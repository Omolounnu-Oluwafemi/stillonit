import { useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '@/components/Button';
import { Choice } from '@/components/Choice';
import { explain } from '@/components/explain';
import { Labelled, Problem } from '@/components/Field';
import { GoalCard } from '@/components/GoalCard';
import { goHome } from '@/components/goHome';
import { PickerField } from '@/components/PickerField';
import { Screen } from '@/components/Screen';
import { localDate, localTime, toDate } from '@/data/clock';
import { getReadingSpeed, startBook } from '@/data/plans';
import { previewPlan } from '@/domain/days';
import { finishAfterMonths, type Weekdays } from '@/domain/plan';
import { count, fullDate, range, SHORT_DAYS, shortDate } from '@/domain/words';

type Finish = '1 month' | '2 months' | 'Pick a date';
const FINISHES: Finish[] = ['1 month', '2 months', 'Pick a date'];

export default function SetPlan() {
  const db = useSQLiteContext();
  const params = useLocalSearchParams<{ title: string; first: string; last: string }>();
  const book = { title: params.title ?? '', firstPage: Number(params.first), lastPage: Number(params.last) };

  const [today] = useState(() => localDate());
  const [startDate, setStartDate] = useState(today);
  const [choice, setChoice] = useState<Finish>('2 months');
  const [picked, setPicked] = useState(() => finishAfterMonths(today, 2));
  const [weekdays, setWeekdays] = useState<Weekdays>([true, true, true, true, true, false, false]);
  const [time, setTime] = useState('20:00');
  const [speed, setSpeed] = useState<number>();
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    getReadingSpeed(db).then(setSpeed, console.error); // The usual 2 minutes a page is fine without it.
  }, [db]);

  const finishDate =
    choice === '1 month' ? finishAfterMonths(startDate, 1)
    : choice === '2 months' ? finishAfterMonths(startDate, 2)
    : picked > startDate ? picked : startDate;
  const preview = previewPlan({ ...book, chapters: [] }, startDate, finishDate, weekdays, speed);

  const start = async () => {
    setSaving(true);
    try {
      await startBook(db, book, { startDate, finishDate, weekdays, reminderTime: time }, localDate());
      goHome();
    } catch (e) {
      setProblem(explain(e));
      setSaving(false);
    }
  };

  return (
    <Screen title="When do you want to finish?">
      <PickerField
        label="Start on" mode="date" value={toDate(startDate)} text={fullDate(startDate)} minimum={toDate(today)}
        onChange={(d) => setStartDate(localDate(d))}
      />
      <Labelled label="Finish in">
        <View style={styles.row} accessibilityRole="radiogroup">
          {FINISHES.map((f) => (
            <Choice key={f} role="radio" title={f} selected={choice === f} onPress={() => setChoice(f)} />
          ))}
        </View>
      </Labelled>
      {choice === 'Pick a date' && (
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
        label="Remind me at" mode="time" value={toDate(today, time)}
        text={toDate(today, time).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
        onChange={(d) => setTime(localTime(d))}
      />
      <Problem message={problem} />
      {preview ? (
        <GoalCard
          compact bookmark={false}
          number={range(preview.fewest, preview.most)}
          unit={preview.most === 1 ? 'page a day' : 'pages a day'}
          line={`About ${count(preview.minutes, 'minute')} on each of ${count(preview.readingDays, 'reading day')}. Finish by ${shortDate(finishDate)}.`}
        >
          <Button kind="dark" title="Start this plan" onPress={start} disabled={saving} />
        </GoalCard>
      ) : (
        <GoalCard compact bookmark={false} number="0" unit="reading days" line="Pick a later finish date or more reading days." />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', gap: 6 } });
