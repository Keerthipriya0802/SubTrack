import { useEffect, useState } from 'react';
import { Clock3, Eye, Pencil, Plus, Search, Trash2, TrendingUp, X } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../services/api';

const empty = { serviceName:'', category:'Entertainment', amount:'', currency:'INR', billingCycle:'Monthly', startDate:'', nextRenewalDate:'', paymentMethod:'UPI', status:'Active', usageStatus:'Occasionally Used', notes:'', isFreeTrial:false, trialStartDate:'', trialEndDate:'', paidPlanAmount:'', billingCycleAfterTrial:'Monthly', autoRenewalEnabled:false };
const money = (value,currency='INR') => new Intl.NumberFormat('en-IN',{style:'currency',currency,maximumFractionDigits:0}).format(value||0);

export default function Subscriptions() {
  const [items,setItems] = useState([]);
  const [filters,setFilters] = useState({search:'',category:'',billingCycle:'',status:'',sort:'',trial:''});
  const [modal,setModal] = useState(false);
  const [form,setForm] = useState(empty);
  const [editing,setEditing] = useState(null);
  const [loading,setLoading] = useState(true);
  const [detail,setDetail] = useState(null);
  const [detailData,setDetailData] = useState(null);
  const [detailLoading,setDetailLoading] = useState(false);
  const load = async () => {
    setLoading(true);
    try { const params = Object.fromEntries(Object.entries(filters).filter(([key,v])=>v && key !== 'trial')); const {data}=await api.get('/subscriptions',{params}); setItems(data.subscriptions); }
    catch { toast.error('Could not load subscriptions'); } finally { setLoading(false); }
  };
  useEffect(()=>{
    const params = Object.fromEntries(Object.entries(filters).filter(([key,v])=>v && key !== 'trial'));
    api.get('/subscriptions',{params})
      .then(({data})=>setItems(data.subscriptions))
      .catch(()=>toast.error('Could not load subscriptions'))
      .finally(()=>setLoading(false));
  },[filters]);
  const openAdd=()=>{setEditing(null);setForm(empty);setModal(true)};
  const openEdit=(item)=>{setEditing(item._id);setForm({...item,startDate:item.startDate?.slice(0,10),nextRenewalDate:item.nextRenewalDate?.slice(0,10),trialStartDate:item.trialStartDate?.slice(0,10)||'',trialEndDate:item.trialEndDate?.slice(0,10)||''});setModal(true)};
  const submit=async(e)=>{
    e.preventDefault();
    try {
      if(editing) await api.put(`/subscriptions/${editing}`,form); else await api.post('/subscriptions',form);
      toast.success(editing?'Subscription updated':'Subscription added'); setModal(false); load();
    } catch(error){toast.error(error.response?.data?.message||'Could not save subscription')}
  };
  const remove=async(item)=>{
    if(!window.confirm(`Delete ${item.serviceName}?`)) return;
    try{await api.delete(`/subscriptions/${item._id}`);toast.success('Subscription deleted');load()}catch{toast.error('Could not delete subscription')}
  };
  const openDetails=async(item)=>{
    setDetail(item);
    setDetailData(null);
    setDetailLoading(true);
    try {
      const [prices,activity]=await Promise.all([
        api.get('/history/prices',{params:{subscriptionId:item._id}}),
        api.get('/history/activity',{params:{subscriptionId:item._id}})
      ]);
      setDetailData({prices:prices.data.priceHistory,activity:activity.data.history});
    } catch(error) {
      toast.error(error.response?.data?.message||'Could not load subscription history');
    } finally {
      setDetailLoading(false);
    }
  };
  const visibleItems=items.filter(item=>filters.trial==='trials'?item.isFreeTrial:filters.trial==='paid'?!item.isFreeTrial:true);
  return <div>
    <div className="page-heading"><div><p className="eyebrow">MANAGE</p><h1>My subscriptions</h1><p>Track plans, billing and usage.</p></div><button className="primary-button" onClick={openAdd}><Plus size={17}/>Add subscription</button></div>
    <div className="toolbar"><label className="search-box"><Search size={18}/><input value={filters.search} onChange={e=>setFilters({...filters,search:e.target.value})} placeholder="Search subscriptions"/></label><select value={filters.trial} onChange={e=>setFilters({...filters,trial:e.target.value})}><option value="">All plans</option><option value="paid">Paid subscriptions</option><option value="trials">Free trials</option></select><select value={filters.category} onChange={e=>setFilters({...filters,category:e.target.value})}><option value="">All categories</option>{['Entertainment','Education','Productivity','Shopping','Software','Others'].map(v=><option key={v}>{v}</option>)}</select><select value={filters.status} onChange={e=>setFilters({...filters,status:e.target.value})}><option value="">All statuses</option>{['Active','Paused','Cancelled'].map(v=><option key={v}>{v}</option>)}</select><select value={filters.billingCycle} onChange={e=>setFilters({...filters,billingCycle:e.target.value})}><option value="">All cycles</option>{['Weekly','Monthly','Quarterly','Half-Yearly','Yearly'].map(v=><option key={v}>{v}</option>)}</select><select value={filters.sort} onChange={e=>setFilters({...filters,sort:e.target.value})}><option value="">Newest</option><option value="priceDesc">Price: high to low</option><option value="priceAsc">Price: low to high</option><option value="renewal">Renewal date</option></select></div>
    {loading?<div className="loading-state"><span className="spinner"/></div>:visibleItems.length===0?<div className="empty-state"><CreditIcon/><h3>No subscriptions found</h3><p>Add a subscription or change your filters.</p><button className="primary-button" onClick={openAdd}><Plus size={17}/>Add subscription</button></div>:<div className="subscription-grid">{visibleItems.map(item=><article className="subscription-card" key={item._id}><div className="subscription-card-head"><div className="service-logo large">{item.serviceName[0]}</div><div><h3>{item.serviceName}</h3><p>{item.category}</p></div><span className={`status ${item.status.toLowerCase()}`}>{item.isFreeTrial?'Free trial':item.status}</span></div><div className="subscription-price"><strong>{item.isFreeTrial?'Free':money(item.amount,item.currency)}</strong><span>{item.isFreeTrial?` · ${money(item.paidPlanAmount,item.currency)} after trial`:`/ ${item.billingCycle.toLowerCase()}`}</span></div><div className="subscription-meta"><span>{item.isFreeTrial?'Trial ends':'Next renewal'}</span><strong>{new Date(item.isFreeTrial?item.trialEndDate:item.nextRenewalDate).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})}</strong></div><div className="card-actions"><button onClick={()=>openDetails(item)} title={`View price and activity history for ${item.serviceName}`}><Eye size={16}/>Details</button><button onClick={()=>openEdit(item)}><Pencil size={16}/>Edit</button><button className="danger" onClick={()=>remove(item)}><Trash2 size={16}/>Delete</button></div></article>)}</div>}
    {modal&&<div className="modal-backdrop"><section className="modal"><div className="modal-head"><div><p className="eyebrow">{editing?'EDIT':'NEW'}</p><h2>{editing?'Edit subscription':'Add subscription'}</h2></div><button className="icon-button" onClick={()=>setModal(false)}><X size={20}/></button></div><form className="subscription-form" onSubmit={submit}>
      <label className="full">Service name<input required value={form.serviceName} onChange={e=>setForm({...form,serviceName:e.target.value})}/></label>
      <label className="full check-option"><input type="checkbox" checked={Boolean(form.isFreeTrial)} onChange={e=>setForm({...form,isFreeTrial:e.target.checked,amount:e.target.checked?0:form.amount,startDate:e.target.checked?(form.trialStartDate||form.startDate):form.startDate,nextRenewalDate:e.target.checked?(form.trialEndDate||form.nextRenewalDate):form.nextRenewalDate})}/>This subscription is a free trial</label>
      <label>Category<select value={form.category} onChange={e=>setForm({...form,category:e.target.value})}>{['Entertainment','Education','Productivity','Shopping','Software','Others'].map(v=><option key={v}>{v}</option>)}</select></label>
      <label>Amount<input required type="number" min="0" step="0.01" value={form.amount} onChange={e=>setForm({...form,amount:e.target.value})}/></label>
      <label>Currency<select value={form.currency} onChange={e=>setForm({...form,currency:e.target.value})}>{['INR','USD','EUR','GBP'].map(v=><option key={v}>{v}</option>)}</select></label>
      <label>Billing cycle<select value={form.billingCycle} onChange={e=>setForm({...form,billingCycle:e.target.value})}>{['Weekly','Monthly','Quarterly','Half-Yearly','Yearly'].map(v=><option key={v}>{v}</option>)}</select></label>
      <label>Start date<input required type="date" value={form.startDate} onChange={e=>setForm({...form,startDate:e.target.value})}/></label>
      <label>Next renewal<input required type="date" value={form.nextRenewalDate} onChange={e=>setForm({...form,nextRenewalDate:e.target.value})}/></label>
      <label>Payment method<select value={form.paymentMethod} onChange={e=>setForm({...form,paymentMethod:e.target.value})}>{['UPI','Credit Card','Debit Card','Net Banking','Other'].map(v=><option key={v}>{v}</option>)}</select></label>
      <label>Status<select value={form.status} onChange={e=>setForm({...form,status:e.target.value})}>{['Active','Paused','Cancelled'].map(v=><option key={v}>{v}</option>)}</select></label>
      <label>Usage status<select value={form.usageStatus} onChange={e=>setForm({...form,usageStatus:e.target.value})}>{['Frequently Used','Occasionally Used','Rarely Used','Not Used'].map(v=><option key={v}>{v}</option>)}</select></label>
      {form.isFreeTrial&&<><label>Trial start date<input required type="date" value={form.trialStartDate} onChange={e=>setForm({...form,trialStartDate:e.target.value,startDate:e.target.value})}/></label><label>Trial end date<input required type="date" value={form.trialEndDate} onChange={e=>setForm({...form,trialEndDate:e.target.value,nextRenewalDate:e.target.value})}/></label><label>Paid plan amount<input required type="number" min="0" step="0.01" value={form.paidPlanAmount} onChange={e=>setForm({...form,paidPlanAmount:e.target.value})}/></label><label>Billing cycle after trial<select value={form.billingCycleAfterTrial} onChange={e=>setForm({...form,billingCycleAfterTrial:e.target.value})}>{['Weekly','Monthly','Quarterly','Half-Yearly','Yearly'].map(v=><option key={v}>{v}</option>)}</select></label><label className="full check-option"><input type="checkbox" checked={Boolean(form.autoRenewalEnabled)} onChange={e=>setForm({...form,autoRenewalEnabled:e.target.checked})}/>Auto-renewal is enabled with the provider</label></>}
      <label className="full">Notes<textarea value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})}/></label>
      <div className="modal-actions"><button type="button" className="secondary-button" onClick={()=>setModal(false)}>Cancel</button><button className="primary-button">{editing?'Save changes':'Add subscription'}</button></div>
    </form></section></div>}
    {detail&&<div className="modal-backdrop" onMouseDown={(event)=>{if(event.target===event.currentTarget)setDetail(null)}}><section className="modal details-modal" role="dialog" aria-modal="true" aria-labelledby="subscription-details-title"><div className="modal-head"><div><p className="eyebrow">SUBSCRIPTION DETAILS</p><h2 id="subscription-details-title">{detail.serviceName}</h2><p>Price changes and account activity</p></div><button className="icon-button" aria-label="Close details" onClick={()=>setDetail(null)}><X size={20}/></button></div>{detailLoading?<div className="loading-state"><span className="spinner"/></div>:!detailData?<div className="empty-state"><p>History could not be loaded. Close this window and try again.</p></div>:<><section className="details-section"><h3><TrendingUp size={17}/>Price history</h3>{detailData.prices.length?<div className="history-table-wrap"><table className="history-table"><thead><tr><th>Date</th><th>Previous</th><th>New price</th><th>Change</th></tr></thead><tbody>{detailData.prices.map((change)=><tr key={change._id}><td>{new Date(change.changedAt).toLocaleDateString()}</td><td>{money(change.previousAmount,change.currency)}</td><td>{money(change.newAmount,change.currency)}</td><td>{change.percentageChange==null?'—':`${change.percentageChange>0?'+':''}${change.percentageChange.toFixed(1)}%`}</td></tr>)}</tbody></table></div>:<p className="muted">No price changes recorded yet.</p>}</section><section className="details-section"><h3><Clock3 size={17}/>Activity history</h3>{detailData.activity.length?<div className="timeline details-timeline">{detailData.activity.map((entry)=><article className="timeline-item" key={entry._id}><span/><div><strong>{entry.description}</strong><small>{new Date(entry.createdAt).toLocaleString()}</small>{(entry.previousValues||entry.newValues)&&<details><summary>View changed values</summary><pre>{JSON.stringify({previous:entry.previousValues,new:entry.newValues},null,2)}</pre></details>}</div></article>)}</div>:<p className="muted">No activity recorded yet.</p>}</section></>}</section></div>}
  </div>
}
function CreditIcon(){return <div className="empty-icon"><Plus size={22}/></div>}
