import { StyleSheet, View } from 'react-native';
import { RankBadge } from '@/components/RankBadge';
import { Screen } from '@/components/Screen';
import { Txt } from '@/components/Txt';
import { useFresh } from '@/components/useFresh';
import { getProgress } from '@/data/progress';
import { RANKS } from '@/domain/ranks';
import { count } from '@/domain/words';
import { radius } from '@/theme/theme';
import { useColors } from '@/theme/useColors';

export default function Ranks() {
  const colors = useColors();
  const { loaded } = useFresh(getProgress);
  const now = loaded?.data.habit.rank;
  return (
    <Screen title="Ranks grow with your habit">
      <Txt>Meet your goal on a reading day and it counts as a kept day. Page numbers don’t matter.</Txt>
      {now !== undefined && (
        <View style={styles.list}>
          {RANKS.map(({ name, days }, i) => {
            const here = i === now;
            return (
              <View key={name} accessible style={[styles.row, here && { backgroundColor: colors.sun }]}>
                <RankBadge rank={i} locked={i > now} />
                <View style={styles.words}>
                  <Txt kind="rankName" color={here ? 'onSun' : 'ink'}>{name}</Txt>
                  <Txt kind="small" color={here ? 'onSun' : 'mute'}>{i === 0 ? 'Where everyone begins' : count(days, 'kept day')}</Txt>
                </View>
                {i <= now && <Txt kind="label" color={here ? 'onSun' : 'ink'}>{here ? 'You are here' : 'Reached'}</Txt>}
              </View>
            );
          })}
        </View>
      )}
      <Txt kind="small" color="mute">Your rank never drops and carries on to your next book.</Txt>
    </Screen>
  );
}

const styles = StyleSheet.create({
  // The rows reach past the page edge, so the yellow one has room around its badge.
  list: { marginHorizontal: -14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 10, paddingHorizontal: 14, borderRadius: radius.box },
  words: { flex: 1 },
});
