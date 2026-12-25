import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, StyleSheet, Platform, BackHandler } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { LucideIcon } from 'lucide-react-native';
import { AppNavigationProvider } from './NavigationContext';
import SideNav from './WebSidebar';
import BottomTabBar from './BottomTabBar';
import MobileTopBar from './MobileTopBar';
import { useResponsive } from '../hooks/useResponsive';
import { theme } from '../theme/theme';

export interface ShellRoute {
  name: string;
  /** Web path (kept in the address bar so refresh / links / back work). */
  path: string;
  component: React.ComponentType<any>;
  /** Phone title bar text. */
  title: string;
  /**
   * Params that can't live in a URL (whole objects). When the page is opened
   * from a URL without them, the shell shows `fallback` instead.
   */
  needsParams?: string[];
  fallback?: string;
  /** Full-screen on phones (no tab bar), e.g. a chat thread. */
  immersive?: boolean;
}

export interface ShellNavItem {
  route: string;
  label: string;
  icon: LucideIcon;
  badge?: number;
}

interface AppShellProps {
  routes: ShellRoute[];
  /** Main sidebar items. */
  primary: ShellNavItem[];
  /** Lower sidebar items (account, help…); on phones they live in the menu. */
  secondary: ShellNavItem[];
  /** Phone bottom tabs (max 5). */
  tabs: ShellNavItem[];
  roleLabel: string;
  home: string;
}

interface Entry {
  key: number;
  name: string;
  params: Record<string, any> | null;
}

const isWeb = Platform.OS === 'web';

interface ScreenHostProps {
  Screen: React.ComponentType<any>;
  name: string;
  params: Record<string, any> | null;
  focused: boolean;
  navigate: (name: string, params?: any) => void;
  goBack: () => void;
  canGoBack: boolean;
}

/** Memoized so hidden tab screens don't re-render on every navigation. */
const ScreenHost = React.memo(function ScreenHost({ Screen, name, params, focused, navigate, goBack, canGoBack }: ScreenHostProps) {
  const value = useMemo(
    () => ({ navigate, goBack, canGoBack, activeRoute: name, routeParams: params, isFocused: focused }),
    [navigate, goBack, canGoBack, name, params, focused]
  );
  return (
    <View style={[styles.screen, !focused && styles.hidden]}>
      <AppNavigationProvider value={value}>
        <Screen {...(params || {})} />
      </AppNavigationProvider>
    </View>
  );
});
let nextKey = 1;

/** Only primitive params go in the URL. */
function toUrl(route: ShellRoute, params: Record<string, any> | null): string {
  const qs = Object.entries(params || {})
    .filter(([, v]) => ['string', 'number', 'boolean'].includes(typeof v))
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join('&');
  return qs ? `${route.path}?${qs}` : route.path;
}

function entryFromLocation(routes: ShellRoute[], home: string): Entry {
  const { pathname, search } = window.location;
  const route = routes.find((r) => r.path === pathname.replace(/\/+$/, '') || (r.path === '/' && pathname === '/'));
  const params: Record<string, any> = {};
  new URLSearchParams(search).forEach((v, k) => { params[k] = v; });
  if (!route) return { key: nextKey++, name: home, params: null };
  if (route.needsParams?.some((p) => params[p] === undefined)) {
    return { key: nextKey++, name: route.fallback || home, params: null };
  }
  return { key: nextKey++, name: route.name, params: Object.keys(params).length ? params : null };
}

/**
 * Signed-in app shell for every role.
 *
 * - One navigation history for all layouts, so resizing across breakpoints
 *   keeps your place.
 * - Web: the address bar follows the screen (deep links, refresh, browser
 *   back/forward). Native: the Android back button walks the history.
 * - Tab screens stay mounted after first visit (hidden when inactive), so
 *   switching tabs doesn't refetch everything or lose scroll position.
 * - Layout by width: sidebar (desktop), icon rail (tablet), top bar + bottom
 *   tabs (phone), on iOS, Android and web alike.
 */
export default function AppShell({ routes, primary, secondary, tabs, roleLabel, home }: AppShellProps) {
  const { isPhone, isDesktop } = useResponsive();
  const insets = useSafeAreaInsets();
  const routeMap = useMemo(() => new Map(routes.map((r) => [r.name, r])), [routes]);

  const [history, setHistory] = useState<{ entries: Entry[]; index: number }>(() => {
    const homeEntry = { key: nextKey++, name: home, params: null };
    if (!isWeb) return { entries: [homeEntry], index: 0 };
    const initial = entryFromLocation(routes, home);
    return initial.name === home && !initial.params
      ? { entries: [initial], index: 0 }
      : { entries: [homeEntry, initial], index: 1 };
  });
  const historyRef = useRef(history);
  historyRef.current = history;

  const current = history.entries[history.index];

  // Web: write the initial state into the browser history and follow back/forward.
  useEffect(() => {
    if (!isWeb) return;
    const { entries, index } = historyRef.current;
    const route = routeMap.get(entries[index].name);
    if (route) window.history.replaceState({ shellIndex: index }, '', toUrl(route, entries[index].params));
    const onPop = (e: PopStateEvent) => {
      const idx = e.state?.shellIndex;
      setHistory((h) => {
        if (typeof idx === 'number' && idx < h.entries.length) return { ...h, index: idx };
        const entry = entryFromLocation(routes, home);
        return { entries: [...h.entries.slice(0, h.index + 1), entry], index: h.index + 1 };
      });
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const navigate = useCallback((name: string, params?: any) => {
    const route = routeMap.get(name);
    if (!route) return;
    const { entries, index } = historyRef.current;
    const cur = entries[index];
    const nextParams = params && Object.keys(params).length ? params : null;
    if (cur.name === name && JSON.stringify(cur.params) === JSON.stringify(nextParams)) return;
    const entry = { key: nextKey++, name, params: nextParams };
    const next = { entries: [...entries.slice(0, index + 1), entry], index: index + 1 };
    setHistory(next);
    if (isWeb) window.history.pushState({ shellIndex: next.index }, '', toUrl(route, nextParams));
  }, [routeMap]);

  const goBack = useCallback(() => {
    const { index } = historyRef.current;
    if (index === 0) {
      navigate(home);
      return;
    }
    if (isWeb) window.history.back();
    else setHistory((h) => ({ ...h, index: Math.max(0, h.index - 1) }));
  }, [navigate, home]);

  // Android hardware back walks the shell history; at the root, the OS exits.
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (historyRef.current.index === 0) return false;
      setHistory((h) => ({ ...h, index: h.index - 1 }));
      return true;
    });
    return () => sub.remove();
  }, []);

  // Tab-like screens (opened without params) stay mounted after first visit.
  const [mounted, setMounted] = useState<string[]>([home]);
  const currentIsTab = !current.params;
  useEffect(() => {
    if (currentIsTab && !mounted.includes(current.name)) setMounted((m) => [...m, current.name]);
  }, [current.name, currentIsTab, mounted]);

  const canGoBack = history.index > 0;
  const renderScreen = (name: string, params: Record<string, any> | null, focused: boolean, key: string) => {
    const route = routeMap.get(name);
    if (!route) return null;
    return (
      <ScreenHost
        key={key}
        Screen={route.component}
        name={name}
        params={params}
        focused={focused}
        navigate={navigate}
        goBack={goBack}
        canGoBack={canGoBack}
      />
    );
  };

  const currentRoute = routeMap.get(current.name);
  const immersive = isPhone && !!currentRoute?.immersive;
  const activeNav = current.name;

  const screens = (
    <View style={styles.screens}>
      {mounted.map((name) => renderScreen(name, null, currentIsTab && current.name === name, `tab-${name}`))}
      {!currentIsTab && renderScreen(current.name, current.params, true, `entry-${current.key}`)}
    </View>
  );

  if (isPhone) {
    return (
      <View style={[styles.phone, { paddingTop: insets.top }]}>
        {!immersive && (
          <MobileTopBar
            title={currentRoute?.title || ''}
            canGoBack={!tabs.some((t) => t.route === current.name) && history.index > 0}
            onBack={goBack}
            menuItems={secondary}
            primaryItems={primary.filter((p) => !tabs.some((t) => t.route === p.route))}
            onNavigate={navigate}
            roleLabel={roleLabel}
          />
        )}
        {screens}
        {!immersive && tabs.length > 1 && <BottomTabBar tabs={tabs} activeTab={activeNav} onTabPress={navigate} />}
      </View>
    );
  }

  return (
    <View style={styles.desktop}>
      <SideNav
        primary={primary}
        secondary={secondary}
        activeRoute={activeNav}
        onNavigate={navigate}
        roleLabel={roleLabel}
        compact={!isDesktop}
      />
      <View style={styles.main}>{screens}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  desktop: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: theme.colors.background,
  },
  phone: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  main: {
    flex: 1,
  },
  screens: {
    flex: 1,
  },
  screen: {
    flex: 1,
  },
  hidden: {
    display: 'none',
  },
});
