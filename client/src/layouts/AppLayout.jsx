import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Bell, CalendarDays, CreditCard, Download, LayoutDashboard, LogOut, Menu, Settings, ShieldCheck, TrendingUp, X } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

const nav = [
  ['/','Dashboard',LayoutDashboard],
  ['/subscriptions','My Subscriptions',CreditCard],
  ['/renewals','Renewals & Calendar',CalendarDays],
  ['/analytics','Analytics',TrendingUp],
  ['/health','Subscription Health',ShieldCheck],
  ['/notifications','Notifications',Bell],
  ['/settings','Settings',Settings],
  ['/data','Import & Export',Download],
];

export default function AppLayout() {
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  useEffect(() => { api.get('/dashboard').then(({data}) => setUnread(data.unreadNotifications)).catch(() => {}); }, []);
  const signOut = () => { logout(); navigate('/login'); };
  return (
    <div className="app-shell">
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div className="sidebar-head"><div className="brand-mark small"><CreditCard size={19}/></div><strong>SubTrack</strong><button className="icon-button sidebar-close" onClick={() => setOpen(false)}><X size={20}/></button></div>
        <nav aria-label="Main navigation">{nav.map(([path,label,Icon]) => <NavLink key={path} to={path} end={path === '/'} onClick={() => setOpen(false)}><Icon size={19}/><span>{label}</span></NavLink>)}</nav>
        <div className="sidebar-user"><div className="avatar">{user?.name?.[0]?.toUpperCase() || 'U'}</div><div><strong>{user?.name}</strong><small>{user?.email}</small></div><button className="icon-button" onClick={signOut} title="Logout"><LogOut size={18}/></button></div>
      </aside>
      {open && <button className="sidebar-backdrop" onClick={() => setOpen(false)} aria-label="Close menu"/>}
      <main className="main-area">
        <header className="topbar"><button className="icon-button menu-button" aria-label="Open navigation menu" onClick={() => setOpen(true)}><Menu size={21}/></button><div className="topbar-actions"><button className="icon-button notification-button" title="Notifications" aria-label={`Notifications${unread > 0 ? `, ${unread} unread` : ''}`} onClick={() => navigate('/notifications')}><Bell size={20}/>{unread > 0 && <span>{unread}</span>}</button><div className="top-avatar" title={user?.name}>{user?.name?.[0] || 'U'}</div></div></header>
        <div className="page-content"><Outlet/></div>
      </main>
    </div>
  );
}
