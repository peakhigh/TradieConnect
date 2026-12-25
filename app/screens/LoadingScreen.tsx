import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated, ActivityIndicator, Platform } from 'react-native';
import { Wrench } from 'lucide-react-native';
import { theme } from '../theme/theme';

/** Shown while the signed-in session is restored. Kept light: it is usually on screen for well under a second. */
export default function LoadingScreen() {
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(opacity, {
      toValue: 1,
      duration: 250,
      delay: 150, // fast restores never flash the splash
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  }, [opacity]);

  return (
    <View style={styles.container} accessibilityLabel="Loading TradieConnect">
      <Animated.View style={[styles.content, { opacity }]}>
        <View style={styles.logo}>
          <Wrench size={30} color={theme.colors.primary} />
        </View>
        <Text style={styles.title}>TradieConnect</Text>
        <ActivityIndicator color="#FFFFFF" style={styles.spinner} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.primary, alignItems: 'center', justifyContent: 'center' },
  content: { alignItems: 'center' },
  logo: {
    width: 64, height: 64, borderRadius: 18, backgroundColor: theme.colors.accent,
    alignItems: 'center', justifyContent: 'center',
  },
  title: { marginTop: 16, color: '#FFFFFF', fontSize: 22, fontWeight: '800', letterSpacing: -0.3 },
  spinner: { marginTop: 24 },
});
