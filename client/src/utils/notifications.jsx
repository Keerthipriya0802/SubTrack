import { AlertTriangle, Bell, CalendarClock, CircleDollarSign, Clock3, EyeOff, FlaskConical, Wallet } from 'lucide-react';

export function NotificationIcon({ type, size = 18 }) {
  if (type?.includes('renewal') || type?.includes('Renewal')) return <CalendarClock size={size}/>;
  if (type?.includes('trial') || type?.includes('Trial')) return <FlaskConical size={size}/>;
  if (type?.includes('Price')) return <CircleDollarSign size={size}/>;
  if (type?.includes('Budget')) return <Wallet size={size}/>;
  if (type?.includes('Unused') || type?.includes('unused')) return <EyeOff size={size}/>;
  if (type?.includes('Overdue')) return <AlertTriangle size={size}/>;
  if (type?.includes('today') || type?.includes('Today')) return <Clock3 size={size}/>;
  return <Bell size={size}/>;
}

