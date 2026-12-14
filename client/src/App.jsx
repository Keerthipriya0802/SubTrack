import { useState } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes, useSearchParams } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import AppLayout from './layouts/AppLayout';
import AuthPage from './pages/AuthPage';
import Dashboard from './pages/Dashboard';
import Subscriptions from './pages/Subscriptions';
import { Renewals, CalendarPage, Analytics, Health, Notifications, Settings } from './pages/SecondaryPages';
import { Trials, ReminderSettings, HouseholdPage, ImportExportPage } from './pages/AdvancedPages';
import './advanced.css';

function SectionTabs({ items, value, onChange }) {
  return <div className="section-tabs" role="tablist">
    {items.map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={value === id} className={value === id ? 'active' : ''} onClick={() => onChange(id)}>{label}</button>)}
  </div>;
}

function RenewalsWorkspace() {
  const [params, setParams] = useSearchParams();
  const initialTab = ['calendar', 'trials'].includes(params.get('tab')) ? params.get('tab') : 'upcoming';
  const [tab, setTab] = useState(initialTab);
  const changeTab = (next) => {
    setTab(next);
    setParams(next === 'upcoming' ? {} : { tab: next }, { replace: true });
  };
  return <><SectionTabs items={ [['upcoming', 'Upcoming'], ['calendar', 'Calendar'], ['trials', 'Free trials']] } value={tab} onChange={changeTab}/><div role="tabpanel">{tab === 'upcoming' ? <Renewals/> : tab === 'calendar' ? <CalendarPage/> : <Trials/>}</div></>;
}

function SettingsWorkspace() {
  const [params, setParams] = useSearchParams();
  const initialTab = params.get('tab') === 'reminders' ? 'reminders' : 'preferences';
  const [tab, setTab] = useState(initialTab);
  const changeTab = (next) => {
    setTab(next);
    setParams(next === 'preferences' ? {} : { tab: next }, { replace: true });
  };
  return <><SectionTabs items={ [['preferences', 'Profile & budget'], ['reminders', 'Reminders']] } value={tab} onChange={changeTab}/><div role="tabpanel">{tab === 'preferences' ? <Settings/> : <ReminderSettings/>}</div></>;
}

function Protected() {
  const { user, loading } = useAuth();
  if (loading) return <div className="loading-state"><span className="spinner" /></div>;
  return user ? <Outlet /> : <Navigate to="/login" replace />;
}
function PublicOnly() {
  const { user, loading } = useAuth();
  if (loading) return <div className="loading-state"><span className="spinner" /></div>;
  return user ? <Navigate to="/" replace /> : <Outlet />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Toaster position="top-right" />
        <Routes>
          <Route element={<PublicOnly />}>
            <Route path="/login" element={<AuthPage mode="login" />} />
            <Route path="/register" element={<AuthPage mode="register" />} />
          </Route>
          <Route element={<Protected />}>
            <Route element={<AppLayout />}>
              <Route index element={<Dashboard />} />
              <Route path="/subscriptions" element={<Subscriptions />} />
              <Route path="/renewals" element={<RenewalsWorkspace />} />
              <Route path="/calendar" element={<Navigate to="/renewals?tab=calendar" replace />} />
              <Route path="/analytics" element={<Analytics />} />
              <Route path="/health" element={<Health />} />
              <Route path="/notifications" element={<Notifications />} />
              <Route path="/settings" element={<SettingsWorkspace />} />
              <Route path="/trials" element={<Navigate to="/renewals?tab=trials" replace />} />
              <Route path="/price-history" element={<Navigate to="/subscriptions" replace />} />
              <Route path="/activity" element={<Navigate to="/subscriptions" replace />} />
              <Route path="/reminders" element={<Navigate to="/settings?tab=reminders" replace />} />
              <Route path="/household" element={<HouseholdPage />} />
              <Route path="/data" element={<ImportExportPage />} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
