import React, { useMemo } from 'react';
import { Home, Search, History, User, MessageCircle, TrendingUp, Wallet, Bell, Settings, HelpCircle } from 'lucide-react-native';
import TradieDashboard from '../screens/tradie/TradieDashboard';
import ExplorerScreen from '../screens/tradie/ExplorerScreen';
import TradieHistoryScreen from '../screens/tradie/TradieHistoryScreen';
import TradieProfileScreen from '../screens/tradie/TradieProfileScreen';
import SubmitQuoteScreen from '../screens/tradie/SubmitQuoteScreen';
import InsightsScreen from '../screens/tradie/InsightsScreen';
import SuburbRankingsScreen from '../screens/tradie/SuburbRankingsScreen';
import SuburbDetailScreen from '../screens/tradie/SuburbDetailScreen';
import TradeOpportunityScreen from '../screens/tradie/TradeOpportunityScreen';
import ChatListScreen from '../screens/chat/ChatListScreen';
import ChatScreen from '../screens/chat/ChatScreen';
import WalletScreen from '../screens/tradie/WalletScreen';
import NotificationsScreen from '../screens/NotificationsScreen';
import SettingsScreen from '../screens/SettingsScreen';
import HelpScreen from '../screens/HelpScreen';
import AppShell, { ShellRoute, ShellNavItem } from './AppShell';
import { useUser } from '../context/UserContext';
import { useNotifications } from '../context/NotificationsContext';

const ROUTES: ShellRoute[] = [
  { name: 'Dashboard', path: '/tradie/dashboard', component: TradieDashboard, title: 'Home' },
  { name: 'Explorer', path: '/tradie/explorer', component: ExplorerScreen, title: 'Find jobs' },
  { name: 'History', path: '/tradie/history', component: TradieHistoryScreen, title: 'My jobs' },
  { name: 'Messages', path: '/tradie/messages', component: ChatListScreen, title: 'Messages' },
  { name: 'Chat', path: '/tradie/messages/chat', component: ChatScreen, title: 'Chat', needsParams: ['chatRoomId'], fallback: 'Messages', immersive: true },
  // The request / quote being edited are passed as objects, so a refreshed
  // URL can't rebuild the form: fall back to the Explorer.
  { name: 'SubmitQuote', path: '/tradie/submit-quote', component: SubmitQuoteScreen, title: 'Quote', needsParams: ['request'], fallback: 'Explorer' },
  { name: 'Wallet', path: '/tradie/wallet', component: WalletScreen, title: 'Wallet' },
  { name: 'Insights', path: '/tradie/insights', component: InsightsScreen, title: 'Insights' },
  { name: 'SuburbRankings', path: '/tradie/insights/rankings', component: SuburbRankingsScreen, title: 'Suburb rankings' },
  { name: 'SuburbDetail', path: '/tradie/insights/suburb', component: SuburbDetailScreen, title: 'Suburb', needsParams: ['suburbKey'], fallback: 'Insights' },
  { name: 'TradeOpportunity', path: '/tradie/insights/trades', component: TradeOpportunityScreen, title: 'Trade opportunities' },
  { name: 'Profile', path: '/tradie/profile', component: TradieProfileScreen, title: 'Profile' },
  { name: 'Notifications', path: '/tradie/notifications', component: NotificationsScreen, title: 'Notifications' },
  { name: 'Settings', path: '/tradie/settings', component: SettingsScreen, title: 'Settings' },
  { name: 'Help', path: '/tradie/help', component: HelpScreen, title: 'Help & FAQ' },
];

export default function TradieTabs() {
  const { unreadMessageCount } = useUser();
  const { unreadCount } = useNotifications();

  const nav = useMemo(() => {
    const primary: ShellNavItem[] = [
      { route: 'Dashboard', label: 'Home', icon: Home },
      { route: 'Explorer', label: 'Find jobs', icon: Search },
      { route: 'History', label: 'My jobs', icon: History },
      { route: 'Messages', label: 'Messages', icon: MessageCircle, badge: unreadMessageCount },
      { route: 'Insights', label: 'Insights', icon: TrendingUp },
      { route: 'Wallet', label: 'Wallet', icon: Wallet },
      { route: 'Profile', label: 'Profile', icon: User },
    ];
    const secondary: ShellNavItem[] = [
      { route: 'Notifications', label: 'Notifications', icon: Bell, badge: unreadCount },
      { route: 'Settings', label: 'Settings', icon: Settings },
      { route: 'Help', label: 'Help & FAQ', icon: HelpCircle },
    ];
    const tabs: ShellNavItem[] = [
      primary[0],
      { ...primary[1], label: 'Jobs' },
      primary[2],
      primary[3],
      primary[6],
    ];
    return { primary, secondary, tabs };
  }, [unreadMessageCount, unreadCount]);

  return <AppShell routes={ROUTES} home="Dashboard" roleLabel="Tradie" {...nav} />;
}
