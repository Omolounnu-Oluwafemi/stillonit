import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { goHome } from '@/components/goHome';
import { PlanForm } from '@/components/PlanForm';
import { localDate } from '@/data/clock';
import { dropPdf, keepPdf } from '@/data/files';
import { getPermission, syncReminders } from '@/data/notify';
import { getReadingSpeed, startBook } from '@/data/plans';
import { previewPlan } from '@/domain/days';
import { finishAfterMonths, type Chapter } from '@/domain/plan';

export default function SetPlan() {
  const db = useSQLiteContext();
  const params = useLocalSearchParams<{
    title: string; first: string; last: string;
    /** Only for a PDF: where the picked copy is, its page count, and its chapters as JSON. */
    uri?: string; pageCount?: string; chapters?: string;
  }>();
  const book = { title: params.title ?? '', firstPage: Number(params.first), lastPage: Number(params.last) };
  const chapters: Chapter[] = params.chapters ? JSON.parse(params.chapters) : [];
  const pageCount = params.pageCount ? Number(params.pageCount) : undefined;
  const [today] = useState(() => localDate());
  const [speed, setSpeed] = useState<number>();

  useEffect(() => {
    getReadingSpeed(db).then(setSpeed, console.error); // The usual 2 minutes a page is fine without it.
  }, [db]);

  return (
    <PlanForm
      isNew
      today={today}
      initial={{
        startDate: today, finish: '2 months', finishDate: finishAfterMonths(today, 2),
        weekdays: [true, true, true, true, true, false, false], reminderTime: '20:00',
      }}
      preview={(c) => previewPlan({ ...book, chapters }, c.startDate, c.finishDate, c.weekdays, speed)}
      action="Start this plan"
      onSave={async (choices) => {
        const filePath = params.uri ? await keepPdf(params.uri) : null;
        try {
          await startBook(db, { ...book, chapters, pageCount, filePath }, choices, localDate());
        } catch (e) {
          if (filePath) dropPdf(filePath);
          throw e;
        }
        syncReminders(db);
        // Now the reason for reminders is clear, so this is the time to ask. Someone who already answered isn't asked again.
        const permission = await getPermission().catch(() => null);
        if (permission !== 'ask') return goHome();
        if (router.canDismiss()) router.dismissAll();
        router.replace('/reminders');
      }}
    />
  );
}
