import React, { useMemo } from 'react';
import { Home, PlusCircle, History, User, MessageCircle, Bell, Settings, HelpCircle } from 'lucide-react-native';
import CustomerDashboard from '../screens/customer/CustomerDashboard';
import PostRequestScreen from '../screens/customer/PostRequestScreen';
import CustomerHistoryScreen from '../screens/customer/CustomerHistoryScreen';
import CustomerProfileScreen from '../screens/customer/CustomerProfileScreen';
import RequestDetailScreen from '../screens/customer/RequestDetailScreen';
import ChatListScreen from '../screens/chat/ChatListScreen';
import ChatScreen from '../screens/chat/ChatScreen';
import NotificationsScreen from '../screens/NotificationsScreen';
import SettingsScreen from '../screens/SettingsScreen';
import HelpScreen from '../screens/HelpScreen';
import AppShell, { ShellRoute, ShellNavItem } from './AppShell';
import { useUser } from '../context/UserContext';
import { useNotifications } from '../context/NotificationsContext';

const ROUTES: ShellRoute[] = [
  { name: 'Dashboard', path: '/dashboard', component: CustomerDashboard, title: 'Home' },
  { name: 'PostRequest', path: '/post-request', component: PostRequestScreen, title: 'Post a job' },
  { name: 'History', path: '/history', component: CustomerHistoryScreen, title: 'History' },
  { name: 'RequestDetail', path: '/request', component: RequestDetailScreen, title: 'Request', needsParams: ['requestId'], fallback: 'Dashboard' },
  // Legacy alias used by older notifications; renders the same quotes screen.
  { name: 'Interests', path: '/requests/interests', component: RequestDetailScreen, title: 'Request', needsParams: ['requestId'], fallback: 'Dashboard' },
  { name: 'Messages', path: '/messages', component: ChatListScreen, title: 'Messages' },
  { name: 'Chat', path: '/messages/chat', component: ChatScreen, title: 'Chat', needsParams: ['chatRoomId'], fallback: 'Messages', immersive: true },
  { name: 'Profile', path: '/profile', component: CustomerProfileScreen, title: 'Profile' },
  { name: 'Notifications', path: '/notifications', component: NotificationsScreen, title: 'Notifications' },
  { name: 'Settings', path: '/settings', component: SettingsScreen, title: 'Settings' },
  { name: 'Help', path: '/help', component: HelpScreen, title: 'Help & FAQ' },
];

export default function CustomerTabs() {
  const { unreadMessageCount } = useUser();
  const { unreadCount } = useNotifications();

  const nav = useMemo(() => {
    const primary: ShellNavItem[] = [
      { route: 'Dashboard', label: 'Home', icon: Home },
      { route: 'PostRequest', label: 'Post a job', icon: PlusCircle },
      { route: 'History', label: 'History', icon: History },
      { route: 'Messages', label: 'Messages', icon: MessageCircle, badge: unreadMessageCount },
      { route: 'Profile', label: 'Profile', icon: User },
    ];
    const secondary: ShellNavItem[] = [
      { route: 'Notifications', label: 'Notifications', icon: Bell, badge: unreadCount },
      { route: 'Settings', label: 'Settings', icon: Settings },
      { route: 'Help', label: 'Help & FAQ', icon: HelpCircle },
    ];
    const tabs: ShellNavItem[] = [
      primary[0],
      { ...primary[1], label: 'Post' },
      primary[2],
      primary[3],
      primary[4],
    ];
    return { primary, secondary, tabs };
  }, [unreadMessageCount, unreadCount]);

  return <AppShell routes={ROUTES} home="Dashboard" roleLabel="Customer" {...nav} />;
}
