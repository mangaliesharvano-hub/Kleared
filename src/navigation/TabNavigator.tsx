import { useEffect, useRef, useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  Platform, Animated, Dimensions,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import DashboardScreen from '../screens/DashboardScreen';
import AskKleanScreen  from '../screens/AskKleanScreen';
import QuickAddModal   from '../components/QuickAddModal';
import { colors, fonts } from '../theme';

const Tab = createBottomTabNavigator();
const { width: W } = Dimensions.get('window');

const HOME_PATH =
  'M 23.951172 4 A 1.50015 1.50015 0 0 0 23.072266 4.3222656 ' +
  'L 8.859375 15.519531 C 7.0554772 16.941163 6 19.113506 6 21.410156 ' +
  'L 6 40.5 C 6 41.863594 7.1364058 43 8.5 43 L 18.5 43 ' +
  'C 19.863594 43 21 41.863594 21 40.5 L 21 30.5 ' +
  'C 21 30.204955 21.204955 30 21.5 30 L 26.5 30 ' +
  'C 26.795045 30 27 30.204955 27 30.5 L 27 40.5 ' +
  'C 27 41.863594 28.136406 43 29.5 43 L 39.5 43 ' +
  'C 40.863594 43 42 41.863594 42 40.5 L 42 21.410156 ' +
  'C 42 19.113506 40.944523 16.941163 39.140625 15.519531 ' +
  'L 24.927734 4.3222656 A 1.50015 1.50015 0 0 0 23.951172 4 z ' +
  'M 24 7.4101562 L 37.285156 17.876953 ' +
  'C 38.369258 18.731322 39 20.030807 39 21.410156 L 39 40 L 30 40 ' +
  'L 30 30.5 C 30 28.585045 28.414955 27 26.5 27 L 21.5 27 ' +
  'C 19.585045 27 18 28.585045 18 30.5 L 18 40 L 9 40 ' +
  'L 9 21.410156 C 9 20.030807 9.6307412 18.731322 10.714844 17.876953 ' +
  'L 24 7.4101562 z';

const NAV_TABS: { name: string; label: string; slot: number; svgPath?: string; svgViewBox?: string; icon?: string }[] = [
  { name: 'Dashboard', label: 'Spend',     slot: 0, svgPath: HOME_PATH, svgViewBox: '0 0 48 48' },
  { name: 'AskKlean',  label: 'Ask Klean', slot: 1, icon: '✶' },
];

const ROUTE_SLOT: Record<string, number> = { Dashboard: 0, AskKlean: 1 };

// Pill floats above the home indicator
const PILL_MARGIN = 24;          // left/right margin from screen edge
const PILL_H      = 66;
const SAFE_BOT    = Platform.OS === 'ios' ? 34 : 16;
const BOTTOM_GAP  = 10;          // gap between pill bottom and safe area bottom

const ADD_BTN_W   = PILL_H;      // perfect circle — same height as pill
const ADD_BTN_GAP = 10;
const PILL_W      = W - PILL_MARGIN * 2 - ADD_BTN_GAP - ADD_BTN_W;

const SLOT_W        = PILL_W / NAV_TABS.length;
const BUBBLE_INSET  = 10;                        // px inset from each side of the slot
const BUBBLE_W      = SLOT_W - BUBBLE_INSET * 2;
const BUBBLE_H      = PILL_H - 10;

const AnimatedPath = Animated.createAnimatedComponent(Path);

function TabItem({
  label, svgPath, svgViewBox, icon, active, onPress, anim,
}: {
  label: string; svgPath?: string; svgViewBox?: string;
  icon?: string; active: boolean; onPress: () => void; anim: Animated.Value;
}) {
  useEffect(() => {
    Animated.spring(anim, {
      toValue: active ? 1 : 0,
      tension: 200, friction: 20,
      useNativeDriver: false,
    }).start();
  }, [active]);

  const iconColor  = anim.interpolate({ inputRange: [0, 1], outputRange: ['rgba(255,255,255,0.40)', 'rgba(255,255,255,0.96)'] });
  const iconScale  = anim.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] });
  const labelColor = anim.interpolate({ inputRange: [0, 1], outputRange: ['rgba(255,255,255,0.32)', 'rgba(255,255,255,0.90)'] });

  return (
    <TouchableOpacity
      style={styles.tabItem}
      onPress={onPress}
      activeOpacity={0.75}
    >
      <Animated.View style={{ alignItems: 'center', transform: [{ scale: iconScale }] }}>
        {svgPath ? (
          <Svg width={20} height={20} viewBox={svgViewBox ?? '0 0 48 48'}>
            <AnimatedPath d={svgPath} fill={iconColor} />
          </Svg>
        ) : (
          <Animated.Text style={[styles.tabIcon, { color: iconColor }]}>{icon}</Animated.Text>
        )}
        <Animated.Text style={[styles.tabLabel, { color: labelColor }]}>{label}</Animated.Text>
      </Animated.View>
    </TouchableOpacity>
  );
}

function CustomTabBar({ state, navigation }: BottomTabBarProps) {
  const activeRoute   = state.routes[state.index]?.name ?? '';
  const activeSlot    = ROUTE_SLOT[activeRoute] ?? 0;
  const [showAdd, setShowAdd] = useState(false);

  // bubbleX is the LEFT edge of the sliding bubble within the pill
  const bubbleX = useRef(new Animated.Value(activeSlot * SLOT_W + BUBBLE_INSET)).current;

  useEffect(() => {
    Animated.spring(bubbleX, {
      toValue: activeSlot * SLOT_W + BUBBLE_INSET,
      tension: 160,
      friction: 20,
      useNativeDriver: true,
    }).start();
  }, [activeSlot]);

  const tabAnims = useRef(
    NAV_TABS.map((t) => new Animated.Value(t.slot === activeSlot ? 1 : 0))
  ).current;

  return (
    <>
      {/* Outer wrapper: floats above safe area, full-width, passthrough for touches outside elements */}
      <View style={styles.outerWrapper} pointerEvents="box-none">

        {/* The glassmorphic pill */}
        <View style={styles.pill}>
          {/* Layer 1: frosted blur */}
          <BlurView intensity={55} tint="dark" style={StyleSheet.absoluteFill} />

          {/* Layer 2: dark tinted glass overlay */}
          <View style={styles.glassOverlay} pointerEvents="none" />

          {/* Layer 3: top-left glass sheen */}
          <LinearGradient
            colors={['rgba(255,255,255,0.10)', 'rgba(255,255,255,0.00)']}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />

          {/* Sliding bubble */}
          <Animated.View
            pointerEvents="none"
            style={[styles.bubble, { transform: [{ translateX: bubbleX }] }]}
          />

          {/* Tab items row */}
          <View style={styles.row}>
            {NAV_TABS.map((tab, idx) => (
              <TabItem
                key={tab.name}
                label={tab.label}
                svgPath={tab.svgPath}
                svgViewBox={tab.svgViewBox}
                icon={tab.icon}
                active={activeRoute === tab.name}
                onPress={() => navigation.navigate(tab.name)}
                anim={tabAnims[idx]}
              />
            ))}
          </View>
        </View>

        {/* ── Add expense bubble ─────────────────────────────────────── */}
        <TouchableOpacity
          style={styles.addBubble}
          activeOpacity={0.80}
          onPress={() => setShowAdd(true)}
        >
          <BlurView intensity={55} tint="dark" style={StyleSheet.absoluteFill} />
          <View style={styles.glassOverlay} pointerEvents="none" />
          <LinearGradient
            colors={['rgba(255,255,255,0.10)', 'rgba(255,255,255,0.00)']}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />
          <Text style={styles.addBubbleTxt}>+</Text>
        </TouchableOpacity>
      </View>

      <QuickAddModal
        visible={showAdd}
        onClose={() => setShowAdd(false)}
        onSaved={() => {
          (navigation as any).navigate('Dashboard', { _refresh: Date.now() });
        }}
      />
    </>
  );
}

export default function TabNavigator() {
  return (
    <Tab.Navigator
      tabBar={(props) => <CustomTabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tab.Screen name="Dashboard" component={DashboardScreen} />
      <Tab.Screen name="AskKlean"  component={AskKleanScreen} />
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  // Transparent full-width container — flex row: pill + add bubble
  outerWrapper: {
    position:        'absolute',
    bottom:           SAFE_BOT + BOTTOM_GAP,
    left:             PILL_MARGIN,
    right:            PILL_MARGIN,
    height:           PILL_H,
    flexDirection:   'row',
    alignItems:      'center',
    gap:              ADD_BTN_GAP,
  },

  // The glassmorphic pill
  pill: {
    width:            PILL_W,
    borderRadius:     PILL_H / 2,
    overflow:        'hidden',
    borderWidth:      1,
    borderColor:     'rgba(255,255,255,0.32)',
    shadowColor:     '#000',
    shadowOffset:    { width: 0, height: 8 },
    shadowOpacity:    0.40,
    shadowRadius:     24,
    elevation:        16,
  },

  glassOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(14,15,12,0.42)',
  },

  // Sliding bubble — full slot width, pill-shaped
  bubble: {
    position:        'absolute',
    top:             (PILL_H - BUBBLE_H) / 2,
    left:             0,
    width:            BUBBLE_W,
    height:           BUBBLE_H,
    borderRadius:     BUBBLE_H / 2,
    backgroundColor: 'rgba(255,255,255,0.11)',
  },

  row: {
    flexDirection: 'row',
    height:         PILL_H,
    alignItems:    'center',
  },

  tabItem: {
    width:          SLOT_W,
    height:         PILL_H,
    alignItems:     'center',
    justifyContent: 'center',
  },

  tabIcon:  { fontSize: 19, marginBottom: 3 },
  tabLabel: { fontFamily: fonts.medium, fontSize: 10, lineHeight: 14, letterSpacing: 0.3 },

  // Add expense bubble — right of pill, same glassmorphic language
  addBubble: {
    width:            ADD_BTN_W,
    height:           PILL_H,
    borderRadius:     PILL_H / 2,
    overflow:        'hidden',
    borderWidth:      1,
    borderColor:     'rgba(255,255,255,0.32)',
    alignItems:      'center',
    justifyContent:  'center',
    shadowColor:     '#000',
    shadowOffset:    { width: 0, height: 8 },
    shadowOpacity:    0.40,
    shadowRadius:     24,
    elevation:        16,
  },
  addBubbleTxt: {
    fontFamily: fonts.medium,
    fontSize:   28,
    lineHeight: 32,
    color:      'rgba(255,255,255,0.90)',
    marginTop:  -2,
  },
});
