import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Bell, CalendarDays, CreditCard, Download, LayoutDashboard, LogOut, Menu, Settings, ShieldCheck, TrendingUp, X } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { NotificationIcon } from '../utils/notifications';
import { relativeTime } from '../utils/time';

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
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [recent, setRecent] = useState([]);
  const dropdownRef = useRef(null);
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const loadNotifications = () => {
    Promise.all([
      api.get('/notifications/unread-count'),
      api.get('/notifications', { params: { page: 1, limit: 5 } })
    ]).then(([countResult, listResult]) => {
      setUnread(countResult.data.unreadCount);
      setRecent(listResult.data.notifications);
    }).catch(() => {});
  };
  useEffect(() => {
    loadNotifications();
  }, []);
  useEffect(() => {
    const close = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) setDropdownOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);
  const markRead = async (item) => {
    if (item.isRead) return;
    await api.patch(`/notifications/${item._id}/read`);
    setRecent((items) => items.map((entry) => entry._id === item._id ? { ...entry, isRead: true } : entry));
    setUnread((count) => Math.max(0, count - 1));
  };
  const markAll = async () => {
    await api.patch('/notifications/read-all');
    setRecent((items) => items.map((item) => ({ ...item, isRead: true })));
    setUnread(0);
  };
  const openNotifications = () => {
    setDropdownOpen((value) => !value);
    if (!dropdownOpen) loadNotifications();
  };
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
        <header className="topbar"><button className="icon-button menu-button" aria-label="Open navigation menu" onClick={() => setOpen(true)}><Menu size={21}/></button><div className="topbar-actions"><div className="notification-dropdown-wrap" ref={dropdownRef}><button className="icon-button notification-button" title="Notifications" aria-label={`Notifications${unread > 0 ? `, ${unread} unread` : ''}`} aria-expanded={dropdownOpen} onClick={openNotifications}><Bell size={20}/>{unread > 0 && <span>{unread}</span>}</button>{dropdownOpen && <section className="notification-dropdown" aria-label="Recent notifications"><div className="notification-dropdown-head"><strong>Notifications</strong>{unread > 0 && <button type="button" onClick={markAll}>Mark all read</button>}</div><div className="notification-dropdown-list">{recent.length ? recent.map((item) => <button type="button" className={`notification-dropdown-item ${item.isRead ? '' : 'unread'}`} key={item._id} onClick={() => markRead(item)}><span className="notification-dropdown-icon"><NotificationIcon type={item.type}/></span><span><strong>{item.title || item.type}</strong><small>{item.message}</small><time>{relativeTime(item.createdAt)}</time></span></button>) : <div className="notification-dropdown-empty"><Bell size={21}/><span>No notifications yet</span></div>}</div><button type="button" className="notification-view-all" onClick={() => { setDropdownOpen(false); navigate('/notifications'); }}>View all notifications</button></section>}</div><div className="top-avatar" title={user?.name}>{user?.name?.[0] || 'U'}</div></div></header>
        <div className="page-content"><Outlet/></div>
      </main>
    </div>
  );
}
