import { useEffect, useRef, useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  Platform, Animated, Dimensions,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import DashboardScreen from '../screens/DashboardScreen';
import EnvelopesScreen from '../screens/EnvelopesScreen';
import FixedScreen     from '../screens/FixedScreen';
import SavingsScreen   from '../screens/SavingsScreen';

import QuickAddModal   from '../components/QuickAddModal';
import { colors } from '../theme';

const Tab = createBottomTabNavigator();
const { width: W } = Dimensions.get('window');

const LEFT_TABS  = [
  { name: 'Dashboard', icon: '⌂' },
  { name: 'Envelopes', icon: '❑' },
];
const RIGHT_TABS = [
  { name: 'Fixed',   icon: '◉' },
  { name: 'Savings', icon: '◈' },
];

// Map route name → display index (0-3) for indicator positioning
// Settings is not in the tab bar — accessed via avatar button
const ROUTE_IDX: Record<string, number> = {
  Dashboard: 0, Envelopes: 1, Fixed: 2, Savings: 3,
};

// ─── Geometry ─────────────────────────────────────────────────────────────────
const BTN_R         = 28;
const PADDING       = 12;
const ARCH_R        = BTN_R + PADDING;      // 40 — arch circle radius
const BTN_BELOW_BAR = 12;                   // button centre above bar when arch open
const ARCH_HW       = Math.sqrt(ARCH_R * ARCH_R - BTN_BELOW_BAR * BTN_BELOW_BAR); // ≈ 38.2
const TOP_MARGIN    = 10;
const ARCH_H        = (ARCH_R - BTN_BELOW_BAR) + TOP_MARGIN;  // 38

const BAR_H         = 68;
const BAR_MARGIN    = 16;
const BAR_CORNER    = 28;
const SAFE_BOT      = Platform.OS === 'ios' ? 34 : 14;
const WRAPPER_H     = ARCH_H + BAR_H + SAFE_BOT;
const PILL_BOT      = ARCH_H + BAR_H;

// Button sits flush-centred in pill when arch is closed, rises to arch when open
const BTN_TOP_FLAT  = ARCH_H + (BAR_H - BTN_R * 2) / 2;  // centred in pill
const BTN_TOP_ARCH  = ARCH_H + BTN_BELOW_BAR - BTN_R;     // elevated
const BTN_RISE      = BTN_TOP_FLAT - BTN_TOP_ARCH;         // pixels it travels up

// Indicator x positions (centre of each tab in screen coords)
const BAR_INNER_W   = W - 2 * (BAR_MARGIN + 4);
const GAP_W         = ARCH_HW * 2 + 16;
const TAB_W         = (BAR_INNER_W - GAP_W) / 4;
const INDICATOR_W   = 20;

function tabCenterX(idx: number): number {
  const left = BAR_MARGIN + 4;
  if (idx < 2) return left + TAB_W * (idx + 0.5);
  return left + TAB_W * 2 + GAP_W + TAB_W * (idx - 2 + 0.5);
}

// ─── SVG pill + arch path ─────────────────────────────────────────────────────
// progress 0 = flat pill, progress 1 = full mountain arch
function buildPath(progress: number): string {
  const cx  = W / 2;
  const m   = BAR_MARGIN;
  const r   = BAR_CORNER;
  const bt  = ARCH_H;
  const bot = PILL_BOT;
  const ar  = BTN_R + progress * PADDING;
  const hw  = progress < 0.02
    ? 0
    : Math.sqrt(Math.max(0, ar * ar - BTN_BELOW_BAR * BTN_BELOW_BAR));

  const parts: string[] = [`M${m + r},${bt}`];
  if (hw >= 1) {
    parts.push(`H${cx - hw}`);
    parts.push(`A${ar},${ar},0,0,1,${cx + hw},${bt}`);
  }
  parts.push(
    `H${W - m - r}`,
    `A${r},${r},0,0,1,${W - m},${bt + r}`,
    `V${bot - r}`,
    `A${r},${r},0,0,1,${W - m - r},${bot}`,
    `H${m + r}`,
    `A${r},${r},0,0,1,${m},${bot - r}`,
    `V${bt + r}`,
    `A${r},${r},0,0,1,${m + r},${bt}`,
    `Z`,
  );
  return parts.join(' ');
}

// ─── Single tab item with animated icon colour + scale ────────────────────────
function TabItem({
  icon, active, onPress, anim,
}: {
  icon: string;
  active: boolean;
  onPress: () => void;
  anim: Animated.Value;
}) {
  useEffect(() => {
    Animated.spring(anim, {
      toValue: active ? 1 : 0,
      tension: 160, friction: 16,
      useNativeDriver: false,   // colour interpolation requires JS driver
    }).start();
  }, [active]);

  const iconColor = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [colors.textMuted, colors.accent],
  });
  const iconScale = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.12],
  });

  return (
    <TouchableOpacity style={styles.item} onPress={onPress} activeOpacity={0.7}>
      <Animated.Text style={[styles.icon, { color: iconColor, transform: [{ scale: iconScale }] }]}>
        {icon}
      </Animated.Text>
    </TouchableOpacity>
  );
}

// ─── Custom tab bar ───────────────────────────────────────────────────────────
function CustomTabBar({ state, navigation }: BottomTabBarProps) {
  const [showAdd, setShowAdd] = useState(false);

  // Arch + button rise
  const archProgress  = useRef(new Animated.Value(0)).current;
  const btnRise       = useRef(new Animated.Value(0)).current;
  const btnScale      = useRef(new Animated.Value(1)).current;
  const glowScale     = useRef(new Animated.Value(1)).current;
  const glowOpacity   = useRef(new Animated.Value(0)).current;

  // Live SVG path driven by archProgress
  const [pathStr, setPathStr] = useState(() => buildPath(0));
  useEffect(() => {
    const id = archProgress.addListener(({ value }) => setPathStr(buildPath(value)));
    return () => archProgress.removeListener(id);
  }, [archProgress]);

  // Button translateY: 0 when flat, -BTN_RISE when arch open
  const btnTranslateY = btnRise.interpolate({
    inputRange: [0, 1], outputRange: [0, -BTN_RISE],
  });

  // Sliding indicator
  const activeRoute  = state.routes[state.index]?.name ?? '';
  const displayIdx   = ROUTE_IDX[activeRoute] ?? -1;
  const indicatorX   = useRef(new Animated.Value(tabCenterX(0))).current;
  const indicatorOpa = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (displayIdx >= 0) {
      Animated.spring(indicatorX, {
        toValue: tabCenterX(displayIdx),
        tension: 200, friction: 22,
        useNativeDriver: true,
      }).start();
      Animated.timing(indicatorOpa, { toValue: 1, duration: 180, useNativeDriver: true }).start();
    } else {
      Animated.timing(indicatorOpa, { toValue: 0, duration: 150, useNativeDriver: true }).start();
    }
  }, [displayIdx]);

  // Per-tab colour animations (4 nav tabs)
  const tabAnims = useRef(
    Array.from({ length: 4 }, (_, i) => new Animated.Value(i === displayIdx ? 1 : 0))
  ).current;

  // Arch open / close
  function openArch() {
    Animated.spring(archProgress, { toValue: 1, tension: 130, friction: 9,  useNativeDriver: false }).start();
    Animated.spring(btnRise,      { toValue: 1, tension: 130, friction: 9,  useNativeDriver: true  }).start();
  }
  function closeArch() {
    Animated.spring(archProgress, { toValue: 0, tension: 110, friction: 12, useNativeDriver: false }).start();
    Animated.spring(btnRise,      { toValue: 0, tension: 110, friction: 12, useNativeDriver: true  }).start();
  }

  function pressBtnIn() {
    openArch();
    Animated.timing(btnScale, { toValue: 0.88, duration: 55, useNativeDriver: true }).start();
  }
  function pressBtnOut() {
    Animated.sequence([
      Animated.timing(btnScale, { toValue: 1.18, duration: 110, useNativeDriver: true }),
      Animated.spring(btnScale,  { toValue: 1,    tension: 220, friction: 10, useNativeDriver: true }),
    ]).start();
    glowScale.setValue(1);
    glowOpacity.setValue(0.5);
    Animated.parallel([
      Animated.timing(glowScale,   { toValue: 1.8, duration: 380, useNativeDriver: true }),
      Animated.timing(glowOpacity, { toValue: 0,   duration: 380, useNativeDriver: true }),
    ]).start();
    setTimeout(() => setShowAdd(true), 90);
  }
  function handleModalClose() {
    setShowAdd(false);
    closeArch();
  }

  return (
    <>
      <View style={[styles.wrapper, { height: WRAPPER_H }]} pointerEvents="box-none">

        {/* ── Glass pill (SVG animates arch) ── */}
        <Svg width={W} height={WRAPPER_H} style={StyleSheet.absoluteFill} pointerEvents="none">
          <Path
            d={pathStr}
            fill="rgba(255, 250, 244, 0.93)"
            stroke="rgba(255, 255, 255, 0.88)"
            strokeWidth={1}
          />
        </Svg>

        {/* ── Sliding orange indicator ── */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.indicator,
            {
              opacity: indicatorOpa,
              transform: [
                { translateX: Animated.subtract(indicatorX, INDICATOR_W / 2) },
              ],
            },
          ]}
        />

        {/* ── Tab items ── */}
        <View style={[styles.bar, { top: ARCH_H }]}>
          {LEFT_TABS.map((tab, i) => (
            <TabItem
              key={tab.name}
              icon={tab.icon}
              active={activeRoute === tab.name}
              onPress={() => navigation.navigate(tab.name)}
              anim={tabAnims[i]}
            />
          ))}

          <View style={{ width: GAP_W }} />

          {RIGHT_TABS.map((tab, i) => (
            <TabItem
              key={tab.name}
              icon={tab.icon}
              active={activeRoute === tab.name}
              onPress={() => navigation.navigate(tab.name)}
              anim={tabAnims[i + 2]}
            />
          ))}
        </View>

        {/* ── Glow ring ── */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.btnGlow,
            {
              top:       BTN_TOP_FLAT,
              left:      W / 2 - BTN_R,
              transform: [{ scale: glowScale }, { translateY: btnTranslateY }],
              opacity:   glowOpacity,
            },
          ]}
        />

        {/* ── Centre button ── */}
        <Animated.View
          style={[
            styles.btnWrap,
            {
              top:       BTN_TOP_FLAT,
              left:      W / 2 - BTN_R,
              transform: [{ translateY: btnTranslateY }, { scale: btnScale }],
            },
          ]}
        >
          <TouchableOpacity onPressIn={pressBtnIn} onPressOut={pressBtnOut} activeOpacity={1}>
            <LinearGradient
              colors={['#E8906A', '#C0581A']}
              start={{ x: 0.15, y: 0 }}
              end={{ x: 0.85, y: 1 }}
              style={styles.btn}
            >
              <Text style={styles.btnPlus}>+</Text>
            </LinearGradient>
          </TouchableOpacity>
        </Animated.View>

      </View>

      <QuickAddModal
        visible={showAdd}
        onClose={handleModalClose}
        onSaved={() => {}}
      />
    </>
  );
}

// ─── Navigator ────────────────────────────────────────────────────────────────
export default function TabNavigator() {
  return (
    <Tab.Navigator
      tabBar={(props) => <CustomTabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tab.Screen name="Dashboard" component={DashboardScreen} />
      <Tab.Screen name="Envelopes" component={EnvelopesScreen} />
      <Tab.Screen name="Fixed"     component={FixedScreen} />
      <Tab.Screen name="Savings"   component={SavingsScreen} />

    </Tab.Navigator>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  wrapper: {
    position:      'absolute',
    bottom:         0,
    left:           0,
    width:          W,
    shadowColor:   '#8B4020',
    shadowOffset:  { width: 0, height: -3 },
    shadowOpacity:  0.10,
    shadowRadius:   24,
    elevation:      14,
  },

  bar: {
    position:      'absolute',
    left:           BAR_MARGIN + 4,
    right:          BAR_MARGIN + 4,
    height:         BAR_H,
    flexDirection: 'row',
    alignItems:    'center',
  },

  item: {
    flex:           1,
    height:         BAR_H,
    alignItems:     'center',
    justifyContent: 'center',
  },

  icon: { fontSize: 20 },

  // Single sliding indicator — absolutely positioned in wrapper
  indicator: {
    position:        'absolute',
    bottom:           SAFE_BOT + 10,
    left:             0,
    width:            INDICATOR_W,
    height:           3,
    borderRadius:     2,
    backgroundColor:  colors.accent,
  },

  btnWrap: { position: 'absolute' },

  btnGlow: {
    position:        'absolute',
    width:            BTN_R * 2,
    height:           BTN_R * 2,
    borderRadius:     BTN_R,
    backgroundColor:  colors.accent,
  },

  btn: {
    width:           BTN_R * 2,
    height:          BTN_R * 2,
    borderRadius:    BTN_R,
    alignItems:      'center',
    justifyContent:  'center',
    shadowColor:     colors.accent,
    shadowOffset:    { width: 0, height: 6 },
    shadowOpacity:   0.40,
    shadowRadius:    14,
    elevation:       12,
    borderWidth:     2,
    borderColor:     'rgba(255, 255, 255, 0.45)',
    overflow:        'hidden',
  },

  btnPlus: {
    fontSize:   30,
    color:      '#fff',
    lineHeight: 36,
    fontWeight: '300' as const,
  },
});
