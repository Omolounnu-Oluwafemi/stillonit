// StillOnIt design values. Same as the style sheet on the design canvas.
export const light = {
  app: '#FFFFFF', ink: '#1B1A22', soft: '#F1F1F4', mute: '#5C5B66', blue: '#2340D9',
  on: '#FFFFFF', sun: '#FFD02E', red: '#D92E4A', line: '#DDDDE3', field: '#8A8994',
};
export const dark: typeof light = {
  app: '#17171D', ink: '#F6F3E6', soft: '#25252E', mute: '#B3B1BD', blue: '#9FB0FF',
  on: '#10122B', sun: '#E9B90F', red: '#FF7D90', line: '#3A3A46', field: '#85838F',
};
// These stay the same in both modes.
export const fixed = { onSun: '#1B1A22', darkButton: '#1B1A22', darkButtonText: '#FFFFFF', badge: '#2340D9', bookmark: '#D92E4A', shade: '#1B1A2299' };

// Only for the pictures.
export const art = { cover: '#FF8FA0', page: '#FFFFFF', lines: '#C9CDE8', leaf: '#1F8A5B' };

// Load with @expo-google-fonts/gabarito and @expo-google-fonts/figtree
export const type = {
  hero: { fontFamily: 'Gabarito_800ExtraBold', fontSize: 88, lineHeight: 80 },
  title: { fontFamily: 'Gabarito_700Bold', fontSize: 32, lineHeight: 35 },
  section: { fontFamily: 'Gabarito_700Bold', fontSize: 20, lineHeight: 24 },
  body: { fontFamily: 'Figtree_400Regular', fontSize: 16, lineHeight: 24 },
  button: { fontFamily: 'Figtree_700Bold', fontSize: 16, lineHeight: 24 },
  small: { fontFamily: 'Figtree_400Regular', fontSize: 14, lineHeight: 20 },
  // Sizes the drawings use for one job only.
  appName: { fontFamily: 'Gabarito_700Bold', fontSize: 60, lineHeight: 66 },
  slogan: { fontFamily: 'Gabarito_700Bold', fontSize: 26, lineHeight: 32 },
  lead: { fontFamily: 'Figtree_400Regular', fontSize: 18, lineHeight: 26 },
  cardTitle: { fontFamily: 'Gabarito_700Bold', fontSize: 40, lineHeight: 44 },
  finishTitle: { fontFamily: 'Gabarito_700Bold', fontSize: 44, lineHeight: 48 },
  cardNumber: { fontFamily: 'Gabarito_800ExtraBold', fontSize: 56, lineHeight: 51 },
  cardUnit: { fontFamily: 'Gabarito_800ExtraBold', fontSize: 24, lineHeight: 28 },
  cardPoints: { fontFamily: 'Gabarito_800ExtraBold', fontSize: 72, lineHeight: 66 },
  rankUp: { fontFamily: 'Gabarito_700Bold', fontSize: 46, lineHeight: 51 },
  rankTitle: { fontFamily: 'Gabarito_700Bold', fontSize: 30, lineHeight: 33 },
  rankName: { fontFamily: 'Gabarito_700Bold', fontSize: 18, lineHeight: 22 },
  stat: { fontFamily: 'Gabarito_800ExtraBold', fontSize: 34, lineHeight: 38 },
  leadBold: { fontFamily: 'Figtree_600SemiBold', fontSize: 18, lineHeight: 26 },
  cardLine: { fontFamily: 'Figtree_500Medium', fontSize: 16, lineHeight: 24 },
  label: { fontFamily: 'Figtree_600SemiBold', fontSize: 14, lineHeight: 20 },
  pill: { fontFamily: 'Figtree_700Bold', fontSize: 14, lineHeight: 20 },
  choice: { fontFamily: 'Figtree_600SemiBold', fontSize: 16, lineHeight: 24 },
  day: { fontFamily: 'Figtree_400Regular', fontSize: 13, lineHeight: 17 },
  dayNumber: { fontFamily: 'Figtree_700Bold', fontSize: 13, lineHeight: 17 },
  tab: { fontFamily: 'Figtree_700Bold', fontSize: 13, lineHeight: 18 },
  // Typed text has no line height, because iPhone draws it off centre.
  input: { fontFamily: 'Figtree_500Medium', fontSize: 16 },
  pageInput: { fontFamily: 'Gabarito_800ExtraBold', fontSize: 72 },
} as const;

export const space = { screen: 20, gap: 16, section: 24, box: 16, card: 20 };
export const radius = { card: 24, box: 18, button: 14, input: 12, day: 9, swatch: 5, pill: 99, page: 6, kept: 8 };
export const minTouch = 44;
export const size = { field: 48, pageField: 112, bars: 64, border: 1.5, tabBar: 62, day: 42, swatch: 16, outline: 2, row: 60, pick: 210, badge: 52, badgeCard: 84, badgeBig: 190, track: 8, trackCard: 12, keptDay: 30, dot: 20 };
