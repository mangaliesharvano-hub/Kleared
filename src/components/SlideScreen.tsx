import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Animated, Dimensions, Modal, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../theme';

const W = Dimensions.get('window').width;

interface Props { visible: boolean; onHide: () => void; children: ReactNode }

// Root-level: wraps in Modal so it sits above everything including the tab bar
export function SlideModal({ visible, onHide, children }: Props) {
  const insets = useSafeAreaInsets();
  const tx     = useRef(new Animated.Value(W)).current;
  const [shown, setShown] = useState(false);

  useEffect(() => {
    if (visible) {
      setShown(true);
      tx.setValue(W);
      Animated.spring(tx, { toValue: 0, tension: 80, friction: 20, useNativeDriver: true }).start();
    } else {
      Animated.timing(tx, { toValue: W, duration: 270, useNativeDriver: true }).start(
        () => setShown(false),
      );
    }
  }, [visible]);

  return (
    <Modal
      visible={shown}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={onHide}
    >
      <Animated.View style={[styles.surface, { paddingTop: insets.top, transform: [{ translateX: tx }] }]}>
        {children}
      </Animated.View>
    </Modal>
  );
}

// Nested: absolute-position overlay inside an already-open SlideModal
export function InlineSlide({ visible, onHide, children }: Props) {
  const tx       = useRef(new Animated.Value(W)).current;
  const [rendered, setRendered] = useState(false);

  useEffect(() => {
    if (visible) {
      setRendered(true);
      tx.setValue(W);
      Animated.spring(tx, { toValue: 0, tension: 80, friction: 20, useNativeDriver: true }).start();
    } else if (rendered) {
      Animated.timing(tx, { toValue: W, duration: 270, useNativeDriver: true }).start(
        () => setRendered(false),
      );
    }
  }, [visible]);

  if (!rendered) return null;

  return (
    <Animated.View style={[styles.surface, StyleSheet.absoluteFill, { transform: [{ translateX: tx }] }]}>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  surface: { flex: 1, backgroundColor: colors.bg },
});
