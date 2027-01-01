import { useSQLiteContext } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '@/components/Button';
import { FallingPetals } from '@/components/Celebration';
import { goHome } from '@/components/goHome';
import { RankBadge } from '@/components/RankBadge';
import { Screen } from '@/components/Screen';
import { Txt } from '@/components/Txt';
import { localDate } from '@/data/clock';
import { getNewRank, markRankSeen } from '@/data/progress';
import { RANKS } from '@/domain/ranks';
import { count, smallNumber } from '@/domain/words';
import { size } from '@/theme/theme';

/** Once for each new rank. Today opens it. */
export default function RankUp() {
  const db = useSQLiteContext();
  const [news, setNews] = useState<Awaited<ReturnType<typeof getNewRank>>>(null);

  useEffect(() => {
    (async () => {
      const found = await getNewRank(db, localDate());
      if (!found) return goHome();
      setNews(found);
      await markRankSeen(db);
    })().catch((e) => {
      console.error('The new rank could not be shown', e);
      goHome();
    });
  }, [db]);

  if (!news) return <Screen sunny />;
  const next = RANKS[news.rank + 1];
  return (
    <View style={styles.fill}>
      <StatusBar style="dark" />
      <Screen
        sunny
        footer={
          <>
            <Txt kind="choice" color="onSun" style={styles.next}>
              {next ? `Next: ${next.name}, in ${count(next.days - news.kept, 'kept day')}` : 'You reached the top rank'}
            </Txt>
            <Button kind="dark" title="Keep going" onPress={goHome} />
          </>
        }
      >
        <View style={styles.middle}>
          <RankBadge rank={news.rank} size={size.badgeBig} />
          <Txt kind="leadBold" color="onSun" style={styles.first}>New rank</Txt>
          <Txt kind="rankUp" color="onSun" accessibilityRole="header" style={styles.centre}>You’re a {RANKS[news.rank].name}</Txt>
          <Txt kind="lead" color="onSun" style={styles.words}>
            You kept {count(news.kept, 'reading day')}. That is {smallNumber(news.weeks)} {news.weeks === 1 ? 'week' : 'weeks'} of showing up.
          </Txt>
        </View>
      </Screen>
      <FallingPetals />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 },
  first: { marginTop: 12 },
  centre: { textAlign: 'center' },
  words: { textAlign: 'center', maxWidth: 300 },
  next: { textAlign: 'center', marginBottom: 8 },
});
