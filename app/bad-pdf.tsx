import { router, useLocalSearchParams } from 'expo-router';
import { Box } from '@/components/Box';
import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { Txt } from '@/components/Txt';

const REASONS = {
  password: ['It has a password', 'Remove the password, or choose another copy.'],
  tooBig: ['It is bigger than 50 MB', 'Choose a smaller copy.'],
  damaged: ['The file may be damaged', 'Download it again, or choose another copy.'],
} as const;

export default function BadPdf() {
  const { reason } = useLocalSearchParams<{ reason: keyof typeof REASONS }>();
  const [what, help] = REASONS[reason] ?? REASONS.damaged;
  return (
    <Screen
      title="We couldn’t read that PDF"
      footer={
        <>
          <Button title="Choose another PDF" onPress={() => router.back()} />
          <Button kind="soft" title="Type the pages myself" onPress={() => router.replace('/type-pages')} />
        </>
      }
    >
      <Box>
        <Txt kind="button">{what}</Txt>
        <Txt kind="small" color="mute">{help}</Txt>
      </Box>
      <Txt>You can also type the page numbers yourself and read from a paper copy.</Txt>
    </Screen>
  );
}
