import React, { createContext, useContext, useEffect, useRef } from 'react';

interface AppNavigationContextType {
  navigate: (screen: string, params?: any) => void;
  goBack: () => void;
  canGoBack: boolean;
  activeRoute: string;
  routeParams?: any;
  /** True while this screen is the one on screen (tab screens stay mounted). */
  isFocused: boolean;
}

const AppNavigationContext = createContext<AppNavigationContextType>({
  navigate: () => {},
  goBack: () => {},
  canGoBack: false,
  activeRoute: 'Dashboard',
  routeParams: null,
  isFocused: true,
});

export const useAppNavigation = () => useContext(AppNavigationContext);

export const AppNavigationProvider = AppNavigationContext.Provider;

/**
 * Navigation for screens inside the signed-in app shell (see AppShell).
 * Use this instead of useNavigation() in screens.
 */
export function useScreenNavigation() {
  const appNav = useAppNavigation();
  return {
    navigate: appNav.navigate,
    goBack: appNav.goBack,
    canGoBack: appNav.canGoBack,
    routeParams: appNav.routeParams,
    isFocused: appNav.isFocused,
  };
}

/**
 * Run `effect` whenever the screen comes back into view (not on first mount).
 * Tab screens stay mounted between visits, so screens that load data with a
 * one-off read use this to refresh it.
 */
export function useOnRefocus(effect: () => void) {
  const { isFocused } = useAppNavigation();
  const wasFocused = useRef(isFocused);
  const latest = useRef(effect);
  latest.current = effect;

  useEffect(() => {
    if (isFocused && !wasFocused.current) latest.current();
    wasFocused.current = isFocused;
  }, [isFocused]);
}

export default AppNavigationContext;
