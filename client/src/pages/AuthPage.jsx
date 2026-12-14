import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Beaker, CreditCard, Eye, EyeOff } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function AuthPage({ mode }) {
  const isLogin = mode === 'login';
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [verificationPending, setVerificationPending] = useState(false);
  const [verificationCode, setVerificationCode] = useState('');
  const [pendingEmail, setPendingEmail] = useState('');
  const { authenticate } = useAuth();
  const navigate = useNavigate();
  const submit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    try {
      if (verificationPending) {
        const { data } = await api.post('/auth/verify-email', { email: pendingEmail, code: verificationCode });
        authenticate(data);
        toast.success('Email verified. Welcome to SubTrack!');
        navigate('/');
        return;
      }
      const { data } = await api.post(`/auth/${isLogin ? 'login' : 'register'}`, form);
      if (data.verificationRequired) {
        setPendingEmail(data.email);
        setVerificationPending(true);
        toast.success('Verification code sent to your email');
        return;
      }
      authenticate(data);
      toast.success(isLogin ? 'Welcome back!' : 'Account created!');
      navigate('/');
    } catch (error) {
      if (isLogin && error.response?.status === 403) {
        setPendingEmail(form.email.trim().toLowerCase());
        setVerificationPending(true);
        toast.error(error.response?.data?.message || 'Verify your email to continue');
      } else if (error.response?.data?.verificationRequired) {
        setPendingEmail(error.response.data.email);
        setVerificationPending(true);
        toast.error(error.response?.data?.message || 'Account created, but the verification email could not be sent');
      } else {
      toast.error(error.response?.data?.message || 'Something went wrong');
      }
    } finally { setSubmitting(false); }
  };
  const resendCode = async () => {
    setSubmitting(true);
    try {
      const { data } = await api.post('/auth/resend-verification', { email: pendingEmail });
      toast.success(data.message);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not resend verification code');
    } finally { setSubmitting(false); }
  };
  const signInDemo = async () => {
    setSubmitting(true);
    try {
      const { data } = await api.post('/auth/demo-login');
      authenticate(data);
      toast.success('Demo account ready. Sample subscriptions are loaded.');
      navigate('/');
    } catch (error) {
      const message = error.response?.data?.message
        || (!error.response ? 'Cannot reach the SubTrack server. Start the backend with npm run dev.' : 'Could not open the demo account');
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };
  return (
    <main className="auth-page">
      <section className="auth-brand">
        <div className="brand-mark"><CreditCard size={24} /></div>
        <h1>SubTrack</h1>
        <p>Subscriptions, organized.</p>
      </section>
      <section className="auth-card">
        <h2>{verificationPending ? 'Verify your email' : isLogin ? 'Welcome back' : 'Create your account'}</h2>
        <p className="auth-subtitle">{verificationPending ? `Enter the 6-digit code sent to ${pendingEmail}. The code expires in 10 minutes.` : isLogin ? 'Sign in to manage your subscriptions.' : 'Start keeping every renewal in view.'}</p>
        <form onSubmit={submit}>
          {verificationPending ? <label>Verification code<input required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={verificationCode} onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, ''))} placeholder="6-digit code" /></label> : <>
            {!isLogin && <label>Full name<input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Alex Morgan" /></label>}
            <label>Email address<input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="you@example.com" /></label>
            <label>Password<div className="password-field"><input required minLength={6} type={showPassword ? 'text' : 'password'} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="Minimum 6 characters" /><button type="button" onClick={() => setShowPassword(!showPassword)} aria-label="Toggle password">{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></div></label>
          </>}
          <button className="primary-button auth-submit" disabled={submitting}>{submitting ? 'Please wait...' : verificationPending ? 'Verify email' : isLogin ? 'Sign in' : 'Create account'}</button>
        </form>
        {verificationPending ? <p className="auth-switch">Didn’t receive a code? <button type="button" className="auth-text-button" disabled={submitting} onClick={resendCode}>Resend code</button></p> : <p className="auth-switch">{isLogin ? 'New to SubTrack?' : 'Already have an account?'} <Link to={isLogin ? '/register' : '/login'}>{isLogin ? 'Create account' : 'Sign in'}</Link></p>}
        {isLogin && import.meta.env.DEV && <div className="demo-login"><button type="button" className="secondary-button" disabled={submitting} onClick={signInDemo}><Beaker size={17}/>{submitting ? 'Preparing demo…' : 'Try demo account'}</button><small>Sample account: user@gmail.com · password: user</small></div>}
      </section>
    </main>
  );
}
