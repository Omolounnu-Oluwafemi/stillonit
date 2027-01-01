import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSpring, withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Ellipse, Path } from 'react-native-svg';
import { art, fixed, light, radius, space } from '@/theme/theme';
import { useColors } from '@/theme/useColors';
import { BookStack } from './BookStack';
import { Txt } from './Txt';

// The scene is drawn in a box of this size, standing on the bottom edge of the yellow.
const SCENE = { width: 350, height: 250 };
const BOOKS = { width: 210, left: 70, bottom: -14, top: 92 };

/** x and height place the head of the flower above the books. lean is in degrees. */
const FLOWERS = [
  { x: 118, height: 62, size: 52, petals: fixed.bookmark, heart: light.sun, lean: -9, delay: 500 },
  { x: 236, height: 70, size: 54, petals: light.blue, heart: art.page, lean: 9, delay: 650 },
  { x: 176, height: 106, size: 72, petals: art.page, heart: fixed.bookmark, lean: 0, delay: 800 },
  { x: 144, height: 92, size: 46, petals: art.cover, heart: art.page, lean: -5, delay: 1000 },
  { x: 208, height: 100, size: 44, petals: art.cover, heart: light.blue, lean: 6, delay: 1150 },
];
const BALLOONS = [
  { x: -2, bottom: 62, size: 54, color: light.blue, delay: 700 },
  { x: 40, bottom: 120, size: 44, color: fixed.bookmark, delay: 1050 },
  { x: 268, bottom: 126, size: 46, color: art.cover, delay: 900 },
  { x: 304, bottom: 54, size: 52, color: fixed.bookmark, delay: 1250 },
];
const PETAL_COLOURS = [art.cover, fixed.bookmark, light.sun, light.blue, art.cover];
const PETALS = 28;

/** The big moment after meeting a goal. Everything moves once, then only sways a little. Still when the phone asks for less motion. */
export function Celebration({ title, points, line }: { title: string; points: number; line: string }) {
  const colors = useColors();
  const { top } = useSafeAreaInsets();
  const rise = useEntrance(0);
  const words = useAnimatedStyle(() => ({ opacity: Math.min(1, rise.get() * 2), transform: [{ scale: 0.6 + 0.4 * rise.get() }] }));
  const books = useAnimatedStyle(() => ({ transform: [{ translateY: 130 * (1 - rise.get()) }] }));
  return (
    <View style={[styles.sky, { backgroundColor: colors.sun, marginTop: -(top + space.gap), paddingTop: top + space.section }]}>
      <StatusBar style="dark" />
      <Animated.View style={[styles.words, words]}>
        <Txt kind="finishTitle" color="onSun" accessibilityRole="header" style={styles.centre}>{title}</Txt>
        {points > 0 && (
          <View accessible accessibilityLabel={`${points} points earned`} style={styles.points}>
            <Txt kind="cardPoints" color="onSun">+{points}</Txt>
            <Txt kind="cardUnit" color="onSun">points</Txt>
          </View>
        )}
        <Txt kind="cardLine" color="onSun" style={styles.centre}>{line}</Txt>
      </Animated.View>
      <View style={styles.scene} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {BALLOONS.map((b) => <Balloon key={b.x} {...b} />)}
        {FLOWERS.map((f) => <Flower key={f.x} {...f} />)}
        <Animated.View style={[styles.books, books]}><BookStack /></Animated.View>
      </View>
    </View>
  );
}

/** Goes from 0 to 1 once, with a small bounce. */
function useEntrance(delay: number) {
  const still = useReducedMotion();
  const value = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (!still) value.set(withDelay(delay, withSpring(1, { damping: 11, stiffness: 110 })));
    return () => cancelAnimation(value);
  }, [delay, still, value]);
  return value;
}

/** Swings between -1 and 1 for as long as the screen is open. */
function useSway(duration: number, delay: number) {
  const still = useReducedMotion();
  const value = useSharedValue(0);
  useEffect(() => {
    if (!still) {
      const ease = Easing.inOut(Easing.sin);
      value.set(withDelay(delay, withTiming(1, { duration: duration / 2, easing: ease }, (done) => {
        if (done) value.set(withRepeat(withTiming(-1, { duration, easing: ease }), -1, true));
      })));
    }
    return () => cancelAnimation(value);
  }, [delay, duration, still, value]);
  return value;
}

function Flower({ x, height, size, petals, heart, lean, delay }: (typeof FLOWERS)[number]) {
  const grow = useEntrance(delay);
  const bloom = useEntrance(delay + 350);
  const sway = useSway(2200 + height * 6, delay + 900);
  const whole = useAnimatedStyle(() => ({ transform: [{ rotate: `${lean + 2.5 * sway.get()}deg` }] }));
  const stem = useAnimatedStyle(() => ({ transform: [{ scaleY: Math.max(0, grow.get()) }] }));
  const head = useAnimatedStyle(() => ({
    transform: [{ scale: Math.max(0, bloom.get()) }, { rotate: `${60 * (bloom.get() - 1)}deg` }],
  }));
  const box = { left: x - size / 2, width: size, height: height + size / 2, bottom: BOOKS.top - 8 };
  return (
    <Animated.View style={[styles.flower, box, whole]}>
      <Animated.View style={[styles.stem, { height }, stem]}>
        <Svg width={40} height={height} viewBox={`0 0 40 ${height}`}>
          <Path d={`M20 ${height}V0`} stroke={art.leaf} strokeWidth={4} strokeLinecap="round" />
          <Path d={`M20 ${height * 0.72}C8 ${height * 0.7} 4 ${height * 0.56} 4 ${height * 0.48}C14 ${height * 0.48} 20 ${height * 0.58} 20 ${height * 0.72}Z`} fill={art.leaf} />
        </Svg>
      </Animated.View>
      <Animated.View style={head}>
        <Svg width={size} height={size} viewBox="0 0 60 60">
          {[0, 45, 90, 135, 180, 225, 270, 315].map((turn) => (
            <Ellipse key={turn} cx={30} cy={13} rx={8.5} ry={13} fill={petals} transform={`rotate(${turn} 30 30)`} />
          ))}
          <Circle cx={30} cy={30} r={9} fill={heart} />
        </Svg>
      </Animated.View>
    </Animated.View>
  );
}

function Balloon({ x, bottom, size, color, delay }: (typeof BALLOONS)[number]) {
  const still = useReducedMotion();
  const up = useSharedValue(still ? 1 : 0);
  const sway = useSway(2600 + size * 12, delay);
  useEffect(() => {
    if (!still) up.set(withDelay(delay, withTiming(1, { duration: 2200, easing: Easing.out(Easing.cubic) })));
    return () => cancelAnimation(up);
  }, [delay, still, up]);
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateY: 320 * (1 - up.get()) + 5 * sway.get() },
      { rotate: `${3 * sway.get()}deg` },
    ],
  }));
  return (
    <Animated.View style={[styles.balloon, { left: x, bottom }, style]}>
      <Svg width={size} height={size * 2.2} viewBox="0 0 50 110">
        <Path d="M25 62C31 76 19 90 25 109" stroke={fixed.onSun} strokeWidth={1.5} fill="none" opacity={0.5} />
        <Path d="M25 57L20 65H30Z" fill={color} />
        <Ellipse cx={25} cy={30} rx={23} ry={29} fill={color} />
        <Ellipse cx={16} cy={19} rx={4} ry={8} fill={art.page} opacity={0.45} transform="rotate(20 16 19)" />
      </Svg>
    </Animated.View>
  );
}

/** Petals that fall once over the whole screen. Put it after the screen, so it is on top. Touches go through it. */
export function FallingPetals() {
  const still = useReducedMotion();
  if (still) return null;
  return (
    <View style={styles.fall} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {Array.from({ length: PETALS }, (_, i) => <Petal key={i} color={PETAL_COLOURS[i % PETAL_COLOURS.length]} />)}
    </View>
  );
}

function Petal({ color }: { color: string }) {
  const { width, height } = useWindowDimensions();
  const [look] = useState(() => ({
    x: Math.random(), size: 10 + Math.random() * 10, drift: 20 + Math.random() * 40, turns: 1 + Math.random() * 2,
    delay: 300 + Math.random() * 1800, duration: 2800 + Math.random() * 1800,
  }));
  const fall = useSharedValue(0);
  useEffect(() => {
    fall.set(withDelay(look.delay, withTiming(1, { duration: look.duration, easing: Easing.linear })));
    return () => cancelAnimation(fall);
  }, [fall, look]);
  const style = useAnimatedStyle(() => ({
    opacity: fall.get() === 0 || fall.get() === 1 ? 0 : 1,
    transform: [
      { translateY: -30 + (height + 60) * fall.get() },
      { translateX: look.drift * Math.sin(fall.get() * Math.PI * 3) },
      { rotate: `${360 * look.turns * fall.get()}deg` },
    ],
  }));
  const shape: ViewStyle = {
    left: look.x * width, width: look.size, height: look.size * 1.5, backgroundColor: color,
    borderTopLeftRadius: look.size, borderBottomRightRadius: look.size, borderTopRightRadius: 2, borderBottomLeftRadius: 2,
  };
  return <Animated.View style={[styles.petal, shape, style]} />;
}

const styles = StyleSheet.create({
  sky: {
    marginHorizontal: -space.screen, paddingHorizontal: space.screen, overflow: 'hidden',
    borderBottomLeftRadius: radius.card, borderBottomRightRadius: radius.card,
  },
  words: { gap: 6, zIndex: 1 },
  points: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: 8 },
  centre: { textAlign: 'center' },
  scene: { ...SCENE, alignSelf: 'center' },
  books: { position: 'absolute', left: BOOKS.left, bottom: BOOKS.bottom, width: BOOKS.width },
  flower: { position: 'absolute', alignItems: 'center', transformOrigin: '50% 100%' },
  stem: { position: 'absolute', bottom: 0, width: 40, transformOrigin: '50% 100%' },
  balloon: { position: 'absolute' },
  fall: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  petal: { position: 'absolute', top: 0 },
});
