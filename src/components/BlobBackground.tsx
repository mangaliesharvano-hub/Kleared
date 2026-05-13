import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View, Dimensions } from 'react-native';
import { colors } from '../theme';
import { useScrollY } from '../context/ScrollContext';

const { width, height } = Dimensions.get('window');
const BLOB = width * 1.25;

// Blob centre in screen coords (upper-left area)
const CX = width  * 0.20;   // 20% from left
const CY = height * 0.12;   // 12% from top

// 14 concentric circles, same centre, decreasing size.
// Per-ring opacity is tiny (0.033) so no individual edge is visible.
// Cumulative alpha at centre ≈ 1-(1-0.033)^14 ≈ 0.38  → soft single glow.
const LAYERS = Array.from({ length: 14 }, (_, i) => 1 - (i / 13) * 0.88);

export default function BlobBackground() {
  const driftX  = useRef(new Animated.Value(0)).current;
  const driftY  = useRef(new Animated.Value(0)).current;
  const scrollY = useScrollY();

  const parallaxY = scrollY.interpolate({
    inputRange:  [0, 500],
    outputRange: [0, -110],
    extrapolate: 'clamp',
  });

  useEffect(() => {
    // Starts at left (driftX = 0), drifts right, comes back
    Animated.loop(
      Animated.sequence([
        Animated.timing(driftX, { toValue: 55,  duration: 7000, useNativeDriver: true }),
        Animated.timing(driftX, { toValue: 10,  duration: 8000, useNativeDriver: true }),
        Animated.timing(driftX, { toValue: 0,   duration: 6000, useNativeDriver: true }),
      ])
    ).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(driftY, { toValue: -28, duration: 5500, useNativeDriver: true }),
        Animated.timing(driftY, { toValue: 18,  duration: 6500, useNativeDriver: true }),
        Animated.timing(driftY, { toValue: 0,   duration: 5000, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  const translateY = Animated.add(driftY, parallaxY);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <View style={styles.base} />

      {LAYERS.map((scale, i) => {
        const size = BLOB * scale;
        // All circles share the same visual centre (CX, CY)
        const top  = CY - size / 2;
        const left = CX - size / 2;
        return (
          <Animated.View
            key={i}
            style={{
              position:        'absolute',
              top,
              left,
              width:            size,
              height:           size,
              borderRadius:     size / 2,
              backgroundColor: colors.blob1,
              opacity:          0.033,
              transform: [{ translateX: driftX }, { translateY }],
            }}
          />
        );
      })}

      <View style={styles.fade} />
    </View>
  );
}

const styles = StyleSheet.create({
  base: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.bg },
  fade: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    height: height * 0.38, backgroundColor: colors.bg, opacity: 0.50,
  },
});
