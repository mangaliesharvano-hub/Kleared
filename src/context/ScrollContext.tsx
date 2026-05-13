import { createContext, type ReactNode, useContext, useRef } from 'react';
import { Animated } from 'react-native';

interface Ctx { scrollY: Animated.Value }

const ScrollContext = createContext<Ctx>({ scrollY: new Animated.Value(0) });

export function ScrollProvider({ children }: { children: ReactNode }) {
  const scrollY = useRef(new Animated.Value(0)).current;
  return <ScrollContext.Provider value={{ scrollY }}>{children}</ScrollContext.Provider>;
}

export function useScrollY() {
  return useContext(ScrollContext).scrollY;
}
