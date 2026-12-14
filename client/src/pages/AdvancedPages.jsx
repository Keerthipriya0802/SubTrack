import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Download, FileUp, Plus, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../services/api';
import { downloadCsv } from '../utils/download';

const money = (value, currency = 'INR') => new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 2 }).format(Number(value) || 0);
const Heading = ({ title, subtitle, action }) => <div className="page-heading"><div><p className="eyebrow">SUBTRACK</p><h1>{title}</h1><p>{subtitle}</p></div>{action}</div>;
const ExportButton = ({ path, filename }) => <button className="secondary-button" onClick={() => downloadCsv(path, filename)}><Download size={16}/>Export CSV</button>;

export function Trials() {
  const [trials, setTrials] = useState([]);
  const [loading, setLoading] = useState(true);
  const load = () => api.get('/trials').then(({ data }) => setTrials(data.trials)).catch(() => toast.error('Could not load trials')).finally(() => setLoading(false));
  useEffect(() => { load(); }, []);
  const changeTrial = async (id, action) => {
    if (action === 'cancel' && !window.confirm('Mark this trial cancelled in SubTrack? This will not cancel it with the service provider.')) return;
    try { await api.patch(`/trials/${id}/${action}`); toast.success(action === 'convert' ? 'Trial marked converted to paid' : 'Trial marked cancelled'); load(); }
    catch (error) { toast.error(error.response?.data?.message || 'Could not update trial'); }
  };
  if (loading) return <div className="loading-state"><span className="spinner"/></div>;
  return <div><Heading title="Free trials" subtitle="See trial end dates and potential charges before they begin."/><div className="advanced-list">{trials.length ? trials.map((trial) => <article className={`advanced-card ${trial.daysRemaining <= 7 && trial.daysRemaining >= 0 ? 'trial-soon' : ''}`} key={trial._id}><div className="service-logo large">{trial.serviceName[0]}</div><div className="advanced-main"><h3>{trial.serviceName}</h3><p>{trial.trialStatus} · Ends {new Date(trial.trialEndDate).toLocaleDateString()}</p><strong>{trial.daysRemaining < 0 ? 'Trial end date passed' : trial.daysRemaining === 0 ? 'Ends today' : `${trial.daysRemaining} days remaining`}</strong></div><div className="trial-charge"><span>Possible charge after trial</span><strong>{money(trial.paidPlanAmount, trial.currency)} / {trial.billingCycleAfterTrial?.toLowerCase()}</strong><small>{trial.autoRenewalEnabled ? 'Auto-renewal is enabled' : 'Auto-renewal not indicated'}</small></div><div className="advanced-actions">{trial.trialStatus !== 'Converted to Paid' && trial.trialStatus !== 'Cancelled' && <><button className="primary-button" onClick={() => changeTrial(trial._id, 'convert')}>Converted to paid</button><button className="secondary-button" onClick={() => changeTrial(trial._id, 'cancel')}>Mark cancelled</button></>}</div></article>) : <div className="empty-state"><h3>No free trials yet</h3><p>Create one from My Subscriptions by selecting “Free trial”.</p></div>}</div></div>;
}

export function PriceHistoryPage() {
  const [items, setItems] = useState([]);
  const [subscriptions, setSubscriptions] = useState([]);
  const [subscriptionId, setSubscriptionId] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => { api.get('/subscriptions').then(({ data }) => setSubscriptions(data.subscriptions)); }, []);
  useEffect(() => { api.get('/history/prices', { params: { subscriptionId } }).then(({ data }) => setItems(data.priceHistory)).catch(() => toast.error('Could not load price history')).finally(() => setLoading(false)); }, [subscriptionId]);
  if (loading) return <div className="loading-state"><span className="spinner"/></div>;
  return <div><Heading title="Price history" subtitle="Review changes to subscription prices over time." action={<ExportButton path="/import-export/price-history.csv" filename="subtrack-price-history.csv"/>}/><div className="toolbar history-filters"><select value={subscriptionId} onChange={(event)=>setSubscriptionId(event.target.value)}><option value="">All subscriptions</option>{subscriptions.map((item)=><option key={item._id} value={item._id}>{item.serviceName}</option>)}</select></div>{items.length ? <div className="panel history-table-wrap"><table className="history-table"><thead><tr><th>Subscription</th><th>Previous</th><th>Current</th><th>Change</th><th>Monthly impact</th><th>Annual impact</th><th>Date</th></tr></thead><tbody>{items.map((item) => <tr key={item._id}><td>{item.subscriptionId?.serviceName || 'Removed subscription'}</td><td>{money(item.previousAmount, item.currency)}</td><td>{money(item.newAmount, item.currency)}</td><td className={item.difference >= 0 ? 'text-danger' : 'text-positive'}>{item.difference >= 0 ? '+' : ''}{money(item.difference, item.currency)} ({item.percentageChange == null ? '— from zero' : `${item.percentageChange.toFixed(1)}%`})</td><td>{money(item.monthlyDifference, item.currency)}</td><td>{money(item.annualDifference, item.currency)}</td><td>{new Date(item.changedAt).toLocaleDateString()}</td></tr>)}</tbody></table></div> : <div className="empty-state"><h3>No price changes recorded</h3><p>Update a subscription’s amount to start tracking changes.</p></div>}</div>;
}

export function ActivityPage() {
  const [items, setItems] = useState([]);
  const [subs, setSubs] = useState([]);
  const [subscriptionId, setSubscriptionId] = useState('');
  const [action, setAction] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => { api.get('/subscriptions').then(({ data }) => setSubs(data.subscriptions)); }, []);
  useEffect(() => { api.get('/history/activity', { params: { subscriptionId, action } }).then(({ data }) => setItems(data.history)).catch(() => toast.error('Could not load activity')).finally(() => setLoading(false)); }, [subscriptionId, action]);
  return <div><Heading title="Subscription activity" subtitle="An audit timeline of subscription changes." action={<ExportButton path="/import-export/activity.csv" filename="subtrack-activity-history.csv"/>}/><div className="toolbar history-filters"><select value={subscriptionId} onChange={(e) => setSubscriptionId(e.target.value)}><option value="">All subscriptions</option>{subs.map((item) => <option key={item._id} value={item._id}>{item.serviceName}</option>)}</select><select value={action} onChange={(e) => setAction(e.target.value)}><option value="">All activity</option>{['created','updated','price_changed','billing_cycle_changed','renewal_date_changed','renewed','paused','resumed','cancelled','status_changed','usage_changed','review_changed','trial_converted','trial_marked_cancelled','deleted'].map((value) => <option key={value} value={value}>{value.replaceAll('_',' ')}</option>)}</select></div>{loading ? <div className="loading-state"><span className="spinner"/></div> : items.length ? <div className="timeline">{items.map((item) => <article className="timeline-item" key={item._id}><span/><div><strong>{item.description}</strong><small>{item.subscriptionId?.serviceName || 'Removed subscription'} · {new Date(item.createdAt).toLocaleString()}</small>{(item.previousValues || item.newValues) && <details><summary>View changed values</summary><pre>{JSON.stringify({ previous: item.previousValues, new: item.newValues }, null, 2)}</pre></details>}</div></article>)}</div> : <div className="empty-state"><h3>No activity yet</h3><p>Changes to subscriptions will appear here.</p></div>}</div>;
}

export function ReminderSettings() {
  const [prefs, setPrefs] = useState(null);
  const [history, setHistory] = useState([]);
  const [custom, setCustom] = useState('');
  const [loading, setLoading] = useState(true);
  const loadHistory = () => api.get('/reminders/history').then(({ data }) => setHistory(data.reminders)).catch(() => toast.error('Could not load reminder history'));
  useEffect(() => { Promise.all([api.get('/reminders/preferences'), api.get('/reminders/history')]).then(([preferencesResponse, historyResponse]) => { setPrefs(preferencesResponse.data.preferences); setCustom(preferencesResponse.data.preferences.customDays.join(', ')); setHistory(historyResponse.data.reminders); }).catch(() => toast.error('Could not load reminder settings')).finally(() => setLoading(false)); }, []);
  if (loading || !prefs) return <div className="loading-state"><span className="spinner"/></div>;
  const save = async (event) => {
    event.preventDefault();
    const customDays = custom.split(',').map((item) => item.trim()).filter(Boolean).map(Number);
    if (customDays.some((value) => !Number.isInteger(value) || value < 0 || value > 365)) return toast.error('Enter whole custom reminder days from 0 to 365');
    try { const { data } = await api.put('/reminders/preferences', { ...prefs, customDays }); setPrefs(data.preferences); toast.success('Reminder preferences saved'); }
    catch (error) { toast.error(error.response?.data?.message || 'Could not save preferences'); }
  };
  const downloadCalendar = async () => {
    try { const { data } = await api.get('/reminders/calendar.ics', { responseType: 'blob' }); const url = URL.createObjectURL(data); const link = document.createElement('a'); link.href = url; link.download = 'subtrack-renewals.ics'; link.click(); URL.revokeObjectURL(url); }
    catch (error) { toast.error(error.response?.data?.message || 'Could not download calendar'); }
  };
  const markRead = async (item) => { try { await api.patch(`/notifications/${item._id}/read`); await loadHistory(); } catch { toast.error('Could not mark reminder as read'); } };
  return <div><Heading title="Smart reminders" subtitle="Choose when and where SubTrack reminds you."/><form className="panel settings-form reminder-form" onSubmit={save}><h3>Renewal timing</h3><div className="reminder-days">{[7,3,1,0].map((day) => <label className="check-option" key={day}><input type="checkbox" checked={prefs.daysBefore.includes(day)} onChange={(event) => setPrefs({ ...prefs, daysBefore: event.target.checked ? [...prefs.daysBefore, day] : prefs.daysBefore.filter((value) => value !== day) })}/>{day === 0 ? 'On renewal date' : `${day} days before`}</label>)}</div><label>Custom days before renewal<input value={custom} onChange={(event) => setCustom(event.target.value)} placeholder="e.g. 14, 30"/></label><h3>Reminder channels</h3><div className="reminder-days">{[['inAppEnabled','In-app notification'],['emailEnabled','Email notification'],['calendarEnabled','Calendar export']].map(([key,title])=><label className="check-option" key={key}><input type="checkbox" checked={prefs[key]} onChange={(event)=>setPrefs({...prefs,[key]:event.target.checked})}/>{title}</label>)}</div><p className="muted">Email reminders require SMTP credentials in the backend environment.</p><div className="inline-actions"><button className="primary-button">Save preferences</button><button type="button" className="secondary-button" onClick={downloadCalendar}><Download size={16}/>Download .ics calendar</button></div></form><section className="panel reminder-history"><h3>Reminder history</h3>{history.length?history.map((item)=><div className="advanced-dashboard-row" key={item._id}><strong>{item.message}</strong><span>{item.channels?.join(', ')||'in-app'}</span><small>{new Date(item.createdAt).toLocaleDateString()}</small>{!item.isRead&&<button className="review" onClick={()=>markRead(item)}>Mark read</button>}</div>):<p className="muted">No reminders have been generated yet.</p>}</section></div>;
}

export function HouseholdPage() {
  const [data, setData] = useState(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [inviteUrl, setInviteUrl] = useState('');
  const [budget, setBudget] = useState('');
  const [form, setForm] = useState({ serviceName: '', amount: '', billingCycle: 'Monthly', nextRenewalDate: '', responsibleMemberId: '' });
  const [params] = useSearchParams();
  const load = useCallback(() => api.get('/households').then(({ data: result }) => { setData(result); setBudget(result.household?.monthlyBudget || ''); }).catch((error) => toast.error(error.response?.data?.message || 'Could not load household')), []);
  useEffect(() => {
    const token = params.get('invite');
    if (token) {
      window.history.replaceState({}, '', '/household');
      api.post('/households/accept', { token }).then(() => { toast.success('Household invitation accepted'); load(); }).catch((error) => toast.error(error.response?.data?.message || 'Could not accept invitation'));
    }
    else load();
  }, [params, load]);
  if (!data) return <div className="loading-state"><span className="spinner"/></div>;
  const create = async (event) => { event.preventDefault(); try { await api.post('/households', { name, monthlyBudget: Number(budget || 0) }); toast.success('Household created'); load(); } catch (error) { toast.error(error.response?.data?.message || 'Could not create household'); } };
  const invite = async (event) => { event.preventDefault(); try { const { data: result } = await api.post('/households/invite', { email }); setInviteUrl(result.inviteUrl); setEmail(''); try { await navigator.clipboard.writeText(result.inviteUrl); toast.success(result.emailSent ? 'Invitation emailed; link copied' : 'Invitation link copied'); } catch { toast.success('Invitation created; copy the link below.'); } } catch (error) { toast.error(error.response?.data?.message || 'Could not create invitation'); } };
  const saveBudget = async (event) => { event.preventDefault(); try { await api.put('/households/budget', { monthlyBudget: Number(budget) }); toast.success('Household budget updated'); load(); } catch (error) { toast.error(error.response?.data?.message || 'Could not update budget'); } };
  const addSubscription = async (event) => { event.preventDefault(); try { await api.post('/households/subscriptions', form); toast.success('Shared subscription added'); setForm({ serviceName: '', amount: '', billingCycle: 'Monthly', nextRenewalDate: '', responsibleMemberId: '' }); load(); } catch (error) { toast.error(error.response?.data?.message || 'Could not add household subscription'); } };
  const remove = async (id) => { if (!window.confirm('Remove this shared subscription?')) return; try { await api.delete(`/households/subscriptions/${id}`); load(); } catch (error) { toast.error(error.response?.data?.message || 'Could not remove subscription'); } };
  if (!data.household) return <div><Heading title="Household" subtitle="Keep shared subscriptions separate from your personal account."/><form className="panel settings-form household-create" onSubmit={create}><h3>Create a household</h3><label>Household name<input required value={name} onChange={(event)=>setName(event.target.value)} placeholder="The Morgan household"/></label><label>Monthly budget<input type="number" min="0" value={budget} onChange={(event)=>setBudget(event.target.value)} placeholder="0"/></label><button className="primary-button"><Plus size={16}/>Create household</button></form></div>;
  const owner = String(data.household.ownerId) === String(JSON.parse(localStorage.getItem('subtrack_user') || '{}').id);
  return <div><Heading title={data.household.name} subtitle="Shared household subscriptions and spending."/><div className="household-summary"><article><p>Monthly spend</p><h2>{money(data.summary.monthlySpending)}</h2></article><article><p>Yearly estimate</p><h2>{money(data.summary.yearlySpending)}</h2></article><article><p>Budget remaining</p><h2>{money(data.summary.remaining)}</h2></article><article><p>Members</p><h2>{data.household.members.length}</h2></article></div>{owner&&<div className="household-grid"><form className="panel settings-form" onSubmit={invite}><h3>Invite a member</h3><label>Email address<input required type="email" value={email} onChange={(event)=>setEmail(event.target.value)} placeholder="member@example.com"/></label><button className="primary-button">Create invitation</button><small>Invitation link is emailed when SMTP is configured and copied to clipboard.</small>{inviteUrl&&<div className="invite-link"><span>Invitation link</span><input readOnly value={inviteUrl} onFocus={(event)=>event.target.select()}/></div>}</form><form className="panel settings-form" onSubmit={saveBudget}><h3>Household budget</h3><label>Monthly budget<input type="number" min="0" value={budget} onChange={(event)=>setBudget(event.target.value)}/></label><button className="secondary-button">Update budget</button></form></div>}<form className="panel household-add-form" onSubmit={addSubscription}><h3>Add shared subscription</h3><div><label>Service<input required value={form.serviceName} onChange={(event)=>setForm({...form,serviceName:event.target.value})}/></label><label>Amount<input required type="number" min="0" value={form.amount} onChange={(event)=>setForm({...form,amount:event.target.value})}/></label><label>Cycle<select value={form.billingCycle} onChange={(event)=>setForm({...form,billingCycle:event.target.value})}>{['Weekly','Monthly','Quarterly','Half-Yearly','Yearly'].map((v)=><option key={v}>{v}</option>)}</select></label><label>Renewal date<input required type="date" value={form.nextRenewalDate} onChange={(event)=>setForm({...form,nextRenewalDate:event.target.value})}/></label><label>Responsible member<select value={form.responsibleMemberId} onChange={(event)=>setForm({...form,responsibleMemberId:event.target.value})}><option value="">Me</option>{data.household.members.filter((member)=>String(member.userId)!==String(JSON.parse(localStorage.getItem('subtrack_user')||'{}').id)).map((member)=><option key={member.userId} value={member.userId}>{member.name}</option>)}</select></label><button className="primary-button">Add to household</button></div></form><div className="panel household-list"><h3>Shared subscriptions</h3>{data.subscriptions.length?data.subscriptions.map((item)=><div className="household-row" key={item._id}><div className="service-logo">{item.serviceName[0]}</div><strong>{item.serviceName}</strong><span>Responsible: {item.responsibleMemberId?.name || 'Member'}</span><b>{money(item.amount,item.currency)} / {item.billingCycle.toLowerCase()}</b><button className="icon-button" onClick={()=>remove(item._id)} title="Remove"><Trash2 size={16}/></button></div>):<p className="muted">No shared subscriptions yet.</p>}</div></div>;
}

export function ImportExportPage() {
  const fileInput = useRef(null);
  const [preview, setPreview] = useState(null);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [fileName, setFileName] = useState('');
  const chooseFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.csv')) {
      toast.error('Choose a CSV file to import');
      return;
    }
    setBusy(true);
    setPreview(null);
    setResult(null);
    setFileName(file.name);
    const body = new FormData();
    body.append('file', file);
    try {
      const { data } = await api.post('/import-export/subscriptions/preview', body);
      setPreview(data);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not validate this CSV file');
    } finally {
      setBusy(false);
    }
  };
  const confirmImport = async () => {
    const rows = preview.rows.filter((row) => !row.error).map((row) => row.data);
    if (!rows.length) return toast.error('There are no valid rows to import');
    setBusy(true);
    try {
      const { data } = await api.post('/import-export/subscriptions/confirm', { rows });
      setResult({ imported: data.imported, invalid: [...preview.rows.filter((row) => row.error), ...(data.invalid || [])] });
      setPreview(null);
      toast.success(`${data.imported} subscription${data.imported === 1 ? '' : 's'} imported`);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not import subscriptions');
    } finally {
      setBusy(false);
    }
  };
  const duplicateCount = preview?.rows.filter((row) => /duplicate/i.test(row.error || '')).length || 0;
  return <div className="import-export-page">
    <Heading title="Import & export" subtitle="Bring your subscriptions in or download a copy whenever you need it."/>
    <section className="panel import-section">
      <div className="import-section-heading"><div><h2>Import subscriptions</h2><p>Upload a CSV to validate and preview records before importing.</p></div></div>
      <input ref={fileInput} hidden type="file" accept=".csv,text/csv" onChange={chooseFile}/>
      <div className="import-upload">
        <div><strong>{fileName || 'Choose a CSV file'}</strong><small>Required columns: serviceName, category, amount, currency, billingCycle, startDate, nextRenewalDate, paymentMethod, status and usageStatus.</small></div>
        <button className="secondary-button" disabled={busy} onClick={() => fileInput.current?.click()}><FileUp size={16}/>{busy ? 'Validating…' : 'Choose CSV'}</button>
      </div>
      {preview && <div className="import-review">
        <div className="import-summary"><strong>{preview.validCount} ready to import</strong><span>{preview.invalidCount} need attention</span>{duplicateCount > 0 && <span>{duplicateCount} duplicate{duplicateCount === 1 ? '' : 's'} detected</span>}</div>
        <div className="import-preview">{preview.rows.map((row) => <div className={row.error ? 'invalid' : 'valid'} key={row.row}><span>Row {row.row}</span><strong>{row.data.serviceName || 'Unnamed subscription'}</strong><span>{row.error || `${money(row.data.amount, row.data.currency)} · ${row.data.billingCycle}`}</span></div>)}</div>
        <button className="primary-button" disabled={busy || !preview.validCount} onClick={confirmImport}>{busy ? 'Importing…' : `Import ${preview.validCount} valid subscriptions`}</button>
      </div>}
      {result && <div className={`import-result ${result.invalid.length ? 'has-errors' : ''}`} role="status"><strong>{result.imported} subscription{result.imported === 1 ? '' : 's'} imported successfully</strong>{result.invalid.length > 0 && <><p>{result.invalid.length} row{result.invalid.length === 1 ? '' : 's'} could not be imported:</p><ul>{result.invalid.map((row, index) => <li key={`${row.row}-${index}`}>Row {row.row}: {row.error}</li>)}</ul></>}</div>}
    </section>
    <section className="panel export-section">
      <div><h2>Export subscriptions</h2><p>Download all subscription records you’re authorized to access.</p></div>
      <ExportButton path="/import-export/subscriptions.csv" filename="subtrack-subscriptions.csv"/>
      <details className="advanced-exports"><summary>Advanced exports</summary><div>{[['Spending analytics','analytics.csv','/import-export/analytics.csv'],['Price history','price-history.csv','/import-export/price-history.csv'],['Activity history','activity.csv','/import-export/activity.csv']].map(([label,filename,path])=><div className="advanced-export-row" key={filename}><span>{label}</span><ExportButton path={path} filename={`subtrack-${filename}`}/></div>)}</div></details>
    </section>
  </div>;
}
