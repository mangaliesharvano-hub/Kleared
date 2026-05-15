import { useEffect, useRef } from 'react';
import {
  View, TouchableOpacity, StyleSheet,
  Platform, Animated, Dimensions,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { BlurView } from 'expo-blur';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import DashboardScreen from '../screens/DashboardScreen';
import AskKleanScreen  from '../screens/AskKleanScreen';
import FundsScreen     from '../screens/FundsScreen';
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
  { name: 'Funds',     label: 'Funds',     slot: 2, icon: '◈' },
];

const ROUTE_SLOT: Record<string, number> = { Dashboard: 0, AskKlean: 1, Funds: 2 };

const BAR_H      = 72;
const SAFE_BOT   = Platform.OS === 'ios' ? 34 : 14;
const WRAPPER_H  = BAR_H + SAFE_BOT;
const SLOT_W     = W / 3;
const INDICATOR_W = 20;

function slotCenterX(slot: number): number {
  return SLOT_W * (slot + 0.5);
}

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
      tension: 160, friction: 16,
      useNativeDriver: false,
    }).start();
  }, [active]);

  const iconColor  = anim.interpolate({ inputRange: [0, 1], outputRange: [colors.textMuted, colors.accent] });
  const iconScale  = anim.interpolate({ inputRange: [0, 1], outputRange: [1, 1.1] });
  const labelColor = anim.interpolate({ inputRange: [0, 1], outputRange: [colors.textMuted, colors.accent] });

  return (
    <TouchableOpacity style={styles.tabItem} onPress={onPress} activeOpacity={0.7}>
      <Animated.View style={{ alignItems: 'center', transform: [{ scale: iconScale }] }}>
        {svgPath ? (
          <Svg width={22} height={22} viewBox={svgViewBox ?? '0 0 48 48'}>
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
  const activeRoute = state.routes[state.index]?.name ?? '';
  const activeSlot  = ROUTE_SLOT[activeRoute] ?? -1;

  const indicatorX   = useRef(new Animated.Value(slotCenterX(0))).current;
  const indicatorOpa = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (activeSlot >= 0) {
      Animated.spring(indicatorX, {
        toValue: slotCenterX(activeSlot),
        tension: 200, friction: 22,
        useNativeDriver: true,
      }).start();
      Animated.timing(indicatorOpa, { toValue: 1, duration: 180, useNativeDriver: true }).start();
    } else {
      Animated.timing(indicatorOpa, { toValue: 0, duration: 150, useNativeDriver: true }).start();
    }
  }, [activeSlot]);

  const tabAnims = useRef(
    NAV_TABS.map((t) => new Animated.Value(t.slot === activeSlot ? 1 : 0))
  ).current;

  return (
    <View style={styles.wrapper} pointerEvents="box-none">
      <BlurView intensity={60} tint="light" style={StyleSheet.absoluteFill} />
      <View style={styles.glassOverlay} pointerEvents="none" />

      <Animated.View
        pointerEvents="none"
        style={[
          styles.indicator,
          {
            opacity:   indicatorOpa,
            transform: [{ translateX: Animated.subtract(indicatorX, INDICATOR_W / 2) }],
          },
        ]}
      />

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
      <Tab.Screen name="Funds"     component={FundsScreen} />
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position:      'absolute',
    bottom:         0,
    left:           0,
    width:          W,
    height:         WRAPPER_H,
    overflow:       'hidden',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.72)',
    shadowColor:    '#000000',
    shadowOffset:   { width: 0, height: -2 },
    shadowOpacity:  0.08,
    shadowRadius:   20,
    elevation:      12,
  },
  glassOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(14,15,12,0.55)',
  },
  row: {
    flexDirection: 'row',
    height:         BAR_H,
    alignItems:     'center',
  },
  tabItem: {
    width:           SLOT_W,
    height:          BAR_H,
    alignItems:      'center',
    justifyContent:  'center',
  },
  tabIcon:  { fontSize: 20, marginBottom: 3 },
  tabLabel: { fontFamily: fonts.semiBold, fontSize: 10, lineHeight: 14, letterSpacing: 0.3 },
  indicator: {
    position:        'absolute',
    top:              0,
    left:             0,
    width:            INDICATOR_W,
    height:           2.5,
    borderRadius:     2,
    backgroundColor:  colors.accent,
  },
});
