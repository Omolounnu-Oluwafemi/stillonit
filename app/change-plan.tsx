import { Redirect, router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { goHome } from '@/components/goHome';
import { PlanForm } from '@/components/PlanForm';
import { Screen } from '@/components/Screen';
import { localDate } from '@/data/clock';
import { syncReminders } from '@/data/notify';
import { changePlan, getPlanToChange } from '@/data/plans';
import { previewChange, reachesTheEnd } from '@/domain/days';

type Loaded = Awaited<ReturnType<typeof getPlanToChange>>;

/** Opened from "Change" on the Plan screen and "Choose a new date" on Today. */
export default function ChangePlan() {
  const db = useSQLiteContext();
  const [today] = useState(() => localDate());
  const [plan, setPlan] = useState<Loaded | 'loading'>('loading');
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    getPlanToChange(db, today).then(setPlan, setError);
  }, [db, today]);

  if (error) throw error;
  if (plan === 'loading') return <Screen title="When do you want to finish?" />;
  if (!plan) return <Redirect href="/" />;

  const { state } = plan;
  // With no reading days left, the old date can't work, so suggest a month.
  return (
    <PlanForm
      isNew={false}
      today={today}
      initial={{
        // Months count from today, or from the start of a plan that hasn't begun.
        startDate: state.startDate > today ? state.startDate : today,
        finish: reachesTheEnd(state) ? 'Pick a date' : '1 month', finishDate: state.finishDate,
        weekdays: state.weekdays, reminderTime: plan.reminderTime ?? '20:00',
      }}
      preview={(c) => previewChange(state, c, today, plan.speed)}
      action="Save changes"
      onSave={async ({ finishDate, weekdays, reminderTime }) => {
        await changePlan(db, plan.planId, { finishDate, weekdays, reminderTime }, localDate());
        syncReminders(db);
        if (router.canGoBack()) router.back();
        else goHome();
      }}
    />
  );
}
