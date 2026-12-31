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
export const fixed = { onSun: '#1B1A22', darkButton: '#1B1A22', darkButtonText: '#FFFFFF', badge: '#2340D9', bookmark: '#D92E4A' };

// Load with @expo-google-fonts/gabarito and @expo-google-fonts/figtree
export const type = {
  hero: { fontFamily: 'Gabarito_800ExtraBold', fontSize: 88, lineHeight: 80 },
  title: { fontFamily: 'Gabarito_700Bold', fontSize: 32, lineHeight: 35 },
  section: { fontFamily: 'Gabarito_700Bold', fontSize: 20, lineHeight: 24 },
  body: { fontFamily: 'Figtree_400Regular', fontSize: 16, lineHeight: 24 },
  button: { fontFamily: 'Figtree_700Bold', fontSize: 16, lineHeight: 24 },
  small: { fontFamily: 'Figtree_400Regular', fontSize: 14, lineHeight: 20 },
} as const;

export const space = { screen: 20, gap: 16, box: 16, card: 20 };
export const radius = { card: 24, box: 18, button: 14, input: 12, pill: 99 };
export const minTouch = 44;
