import { useEffect, useState } from 'react';
import { ArrowRight, CircleDollarSign, CreditCard, Layers3, RefreshCw } from 'lucide-react';
import { LineChart, Line, PieChart, Pie, Cell, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { Link } from 'react-router-dom';
import api from '../services/api';

const money = (value, currency = 'INR') => new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 0 }).format(value || 0);
const colors = ['#7367f0', '#a78bfa', '#4cc9b0', '#f59e0b', '#60a5fa', '#94a3b8'];

export default function Dashboard() {
  const [data,setData] = useState(null);
  const [error,setError] = useState('');
  useEffect(() => { api.get('/dashboard').then(({data}) => setData(data)).catch(() => setError('Could not load dashboard')); }, []);
  if (error) return <div className="error-state">{error}</div>;
  if (!data) return <div className="loading-state"><span className="spinner"/></div>;
  const s = data.summary;
  const cards = [
    ['Total subscriptions', s.totalSubscriptions, CreditCard],
    ['Active subscriptions', s.activeSubscriptions, Layers3],
    ['Monthly spending', money(s.monthlySpending), CircleDollarSign],
    ['Upcoming renewals', s.upcomingRenewals, RefreshCw],
    ['Active free trials', s.activeTrials, CreditCard],
  ];
  return (
    <div>
      <div className="page-heading"><div><p className="eyebrow">OVERVIEW</p><h1>Good morning</h1><p>Here is what is happening with your subscriptions.</p></div><Link className="primary-button" to="/subscriptions"><CreditCard size={17}/>Add subscription</Link></div>
      <div className="summary-grid">{cards.map(([label,value,Icon]) => <article className="summary-card" key={label}><div className="summary-icon"><Icon size={20}/></div><p>{label}</p><h3>{value}</h3>{label==='Active free trials'&&<small>{s.trialsExpiringSoon} ending within 7 days</small>}</article>)}</div>
      <div className="dashboard-grid">
        <article className="panel spending-panel"><div className="panel-head"><div><p>Spending trend</p><h3>{money(s.monthlySpending)} <small>/ month</small></h3></div></div><div className="chart-box"><ResponsiveContainer><LineChart data={data.monthlyTrend}><XAxis dataKey="month" axisLine={false} tickLine={false}/><YAxis axisLine={false} tickLine={false} width={42}/><Tooltip formatter={(v) => money(v)}/><Line type="monotone" dataKey="amount" stroke="#7367f0" strokeWidth={3} dot={{r:4,fill:'#fff',strokeWidth:2}}/></LineChart></ResponsiveContainer></div></article>
        <article className="panel"><div className="panel-head"><div><p>Spending by category</p></div></div><div className="donut-wrap"><ResponsiveContainer><PieChart><Pie data={data.categorySpending} dataKey="value" innerRadius={55} outerRadius={78} paddingAngle={3}>{data.categorySpending.map((_,i)=><Cell key={i} fill={colors[i]}/>)}</Pie><Tooltip formatter={(v) => money(v)}/></PieChart></ResponsiveContainer><div className="donut-total"><strong>{money(s.monthlySpending)}</strong><small>Monthly</small></div></div><div className="legend">{data.categorySpending.filter(x=>x.value>0).map((x,i)=><span key={x.name}><i style={{background:colors[i]}}/> {x.name}</span>)}</div></article>
        <article className="panel renewals-panel"><div className="panel-head"><div><p>Upcoming renewals</p></div><Link to="/renewals">View all <ArrowRight size={15}/></Link></div>{data.upcomingRenewals.map((item)=><div className="renewal-row" key={item._id}><div className="service-logo">{item.serviceName[0]}</div><div><strong>{item.serviceName}</strong><small>{item.billingCycle}</small></div><div className="renewal-amount"><strong>{money(item.amount,item.currency)}</strong><small className={item.daysRemaining<=7?'due-soon':''}>{item.daysRemaining===0?'Today':item.daysRemaining<0?'Overdue':`In ${item.daysRemaining} days`}</small></div></div>)}</article>
        <article className="panel budget-panel"><div className="panel-head"><p>Budget overview</p></div><div className="budget-number"><strong>{money(data.budget.spending)}</strong><span>of {money(data.budget.limit)}</span></div><div className="progress"><span style={{width:`${Math.min(data.budget.utilization,100)}%`}}/></div><div className="budget-meta"><span>{Math.round(data.budget.utilization)}% used</span><strong>{money(data.budget.remaining)} remaining</strong></div>{data.budget.utilization>=80&&<div className={data.budget.utilization>=100?'budget-warning exceeded':'budget-warning'}>{data.budget.utilization>=100?'Budget exceeded':'Approaching budget limit'}</div>}</article>
      </div>
    </div>
  );
}
