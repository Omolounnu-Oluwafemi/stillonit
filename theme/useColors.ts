import { useColorScheme } from 'react-native';
import { dark, light } from './theme';

/** The colours for the phone's current light or dark mode. */
export const useColors = () => (useColorScheme() === 'dark' ? dark : light);
