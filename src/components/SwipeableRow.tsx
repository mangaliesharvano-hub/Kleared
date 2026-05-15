import { type ReactNode, useRef, useState } from 'react';
import {
  Animated, PanResponder, View,
  TouchableOpacity, Text, StyleSheet,
} from 'react-native';
import { colors, fonts, radius } from '../theme';

const DELETE_W = 72;
const SNAP_AT  = 40;

interface Props {
  children: ReactNode;
  onDelete: () => void;
}

export default function SwipeableRow({ children, onDelete }: Props) {
  const tx       = useRef(new Animated.Value(0)).current;
  const isOpen   = useRef(false);

  // isSnapped drives a real React state re-render so the tap-overlay
  // appears/disappears after the spring animation finishes.
  const [isSnapped, setIsSnapped] = useState(false);

  // Delete button slides in from the right as the row moves left.
  // tx: 0 → -DELETE_W   ⟹   btnTx: DELETE_W → 0
  const btnTx = tx.interpolate({
    inputRange:  [-DELETE_W, 0],
    outputRange: [0, DELETE_W],
    extrapolate: 'clamp',
  });

  function snap(to: number) {
    Animated.spring(tx, {
      toValue: to, tension: 140, friction: 16, useNativeDriver: true,
    }).start(() => {
      isOpen.current  = to !== 0;
      setIsSnapped(to !== 0);   // triggers re-render to show/hide tap overlay
    });
  }

  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, { dx, dy }) =>
        Math.abs(dx) > 4 && Math.abs(dx) > Math.abs(dy),

      onPanResponderGrant: () => {
        // If the row is open and user starts touching → close it
        // (unless they then drag right, handled in release)
      },

      onPanResponderMove: (_, { dx }) => {
        const base = isOpen.current ? -DELETE_W : 0;
        tx.setValue(Math.max(-DELETE_W - 6, Math.min(0, base + dx)));
      },

      onPanResponderRelease: (_, { dx, vx }) => {
        const open = isOpen.current;
        if (!open && (dx < -SNAP_AT || vx < -0.5)) snap(-DELETE_W);
        else if (open && (dx > SNAP_AT || vx > 0.5)) snap(0);
        else snap(open ? -DELETE_W : 0);
      },

      onPanResponderTerminate: () => {
        snap(isOpen.current ? -DELETE_W : 0);
      },

      onShouldBlockNativeResponder: () => true,
    })
  ).current;

  function handleDelete() {
    snap(0);
    onDelete();
  }

  function handleClose() {
    snap(0);
  }

  return (
    <View style={styles.wrap}>

      {/* ── Delete zone — slides in from the right as row slides left ── */}
      <Animated.View
        style={[styles.deleteWrap, { transform: [{ translateX: btnTx }] }]}
        pointerEvents="none"   // touch is handled by the overlay below
      >
        <View style={styles.deleteBtn}>
          <Text style={styles.deleteIcon}>⊗</Text>
        </View>
      </Animated.View>

      {/* ── Row content — slides left ── */}
      <Animated.View
        style={{ transform: [{ translateX: tx }] }}
        {...pan.panHandlers}
      >
        {children}
      </Animated.View>

      {/*
        ── Tap overlay (rendered on top, only when snapped open) ──────────────
        React Native transforms don't move the hit-test area, so the row
        content would block taps on the delete button. This overlay is
        rendered AFTER the row (higher z-order) and covers the exposed
        DELETE_W zone once the snap animation finishes.
      */}
      {isSnapped && (
        <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
          {/* Right side → delete */}
          <TouchableOpacity
            style={[styles.hitDelete]}
            onPress={handleDelete}
            activeOpacity={0.7}
          />
          {/* Left side → close */}
          <TouchableOpacity
            style={[styles.hitClose]}
            onPress={handleClose}
            activeOpacity={1}
          />
        </View>
      )}

    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { overflow: 'hidden' },

  deleteWrap: {
    position:        'absolute',
    right:            0,
    top:              0,
    bottom:           0,
    width:            DELETE_W,
    paddingVertical:  5,
    paddingHorizontal: 8,
  },
  deleteBtn: {
    flex:            1,
    backgroundColor: colors.expense,
    borderRadius:    radius.lg,
    alignItems:      'center',
    justifyContent:  'center',
  },
  deleteIcon: {
    fontSize:   22,
    color:      '#fff',
    fontFamily: fonts.regular,
  },

  // Tap targets rendered on top when row is snapped open
  hitDelete: {
    position: 'absolute',
    right:     0,
    top:       0,
    bottom:    0,
    width:     DELETE_W,
  },
  hitClose: {
    position: 'absolute',
    left:     0,
    top:      0,
    bottom:   0,
    right:    DELETE_W,
  },
});
