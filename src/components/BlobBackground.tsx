import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View, Dimensions } from 'react-native';
import { colors } from '../theme';
import { useScrollY } from '../context/ScrollContext';

const { width, height } = Dimensions.get('window');
const BLOB = width * 1.4;

const CX = width  * 0.18;
const CY = height * 0.10;

const LAYERS = Array.from({ length: 10 }, (_, i) => 1 - (i / 9) * 0.85);

export default function BlobBackground() {
  const driftX  = useRef(new Animated.Value(0)).current;
  const driftY  = useRef(new Animated.Value(0)).current;
  const scrollY = useScrollY();

  const parallaxY = scrollY.interpolate({
    inputRange:  [0, 500],
    outputRange: [0, -80],
    extrapolate: 'clamp',
  });

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(driftX, { toValue: 60,  duration: 8000, useNativeDriver: true }),
        Animated.timing(driftX, { toValue: 15,  duration: 9000, useNativeDriver: true }),
        Animated.timing(driftX, { toValue: 0,   duration: 7000, useNativeDriver: true }),
      ])
    ).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(driftY, { toValue: -30, duration: 6000, useNativeDriver: true }),
        Animated.timing(driftY, { toValue: 20,  duration: 7000, useNativeDriver: true }),
        Animated.timing(driftY, { toValue: 0,   duration: 5500, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  const translateY = Animated.add(driftY, parallaxY);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <View style={styles.base} />

      {/* Outer warm glow — very subtle on dark bg */}
      {LAYERS.map((scale, i) => {
        const size = BLOB * scale;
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
              backgroundColor: i < 5 ? colors.blob1 : colors.blob2,
              opacity:          0.055,
              transform: [{ translateX: driftX }, { translateY }],
            }}
          />
        );
      })}

      {/* Bottom fade to bg — smooths the gradient edge */}
      <View style={styles.fade} />
    </View>
  );
}

const styles = StyleSheet.create({
  base: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.bg },
  fade: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    height: height * 0.45, backgroundColor: colors.bg, opacity: 0.75,
  },
});
