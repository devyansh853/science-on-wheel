import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { api } from '../lib/api';
import { useInvalidation } from '../lib/invalidation';
import { Modal } from './Modal';
import type { User } from '../lib/auth';
import { useAuth } from '../lib/auth';
import { Panel, EmptyState } from './Studio';
import '../styles/operations.css';

const emptyForm = {name:'',email:'',phone:'',username:'',password:''};
export function SchoolCoordinatorsManager() {
  const {user} = useAuth();
  const [coordinators,setCoordinators] = useState<User[]>([]);
  const [loading,setLoading] = useState(true);
  const [loadError,setLoadError] = useState('');
  const [showAddModal,setShowAddModal] = useState(false);
  const [form,setForm] = useState(emptyForm);
  const [message,setMessage] = useState('');
  const [error,setError] = useState('');
  const [submitting,setSubmitting] = useState(false);
  const [search,setSearch] = useState('');
  function loadCoordinators() {setLoading(true);setLoadError('');api.get('/users/school-coordinators').then(r=>setCoordinators(r.data)).catch(()=>setLoadError('School accounts could not be loaded. Please try again.')).finally(()=>setLoading(false));}
  useEffect(() => { loadCoordinators(); },[]);
  useInvalidation('users', loadCoordinators);
  async function handleAddUser(event:FormEvent) {
    event.preventDefault();if(submitting)return;setMessage('');setError('');setSubmitting(true);
    try{await api.post('/users/school-coordinators',form);setMessage('School account created successfully.');setForm(emptyForm);setShowAddModal(false);loadCoordinators();}
    catch(e:any){setError(e.response?.data?.message || 'Failed to create user account.');}
    finally{setSubmitting(false);}
  }
  const filtered=coordinators.filter(c=>`${c.name} ${c.username} ${c.email}`.toLowerCase().includes(search.toLowerCase().trim()));
  return <div className="ops-team-manager"><Panel title="School account directory" subtitle="Login profiles visible to your role. Ask an administrator to provision colleague accounts; matching a school name alone never grants directory access." action={user?.role==='ADMIN'?<button className="primary" onClick={()=>{setError('');setShowAddModal(true);}}>+ Add school account</button>:undefined}>
    {message&&<div className="ops-success" role="status">{message}</div>}
    <div className="ops-toolbar"><label>Find a colleague<input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Name, username or email…"/></label><span className="ops-result-count" aria-live="polite">{loading?'Loading…':loadError?'Unavailable':`${coordinators.length} school accounts`}</span></div>
    {loading?<p className="ops-loading" role="status">Loading school accounts…</p>:loadError?<div className="ops-alert" role="alert">{loadError} <button onClick={loadCoordinators}>Try again</button></div>:!filtered.length?<EmptyState title={coordinators.length?'No matching colleagues':'Your school team starts here'} description={coordinators.length?'Try searching for another name or username.':'Create a school account for a teacher, lab assistant or coordinator.'}/>:<div className="ops-table-wrap"><table className="ops-team-table"><thead><tr><th scope="col">Staff member</th><th scope="col">Contact</th><th scope="col">Account</th><th scope="col">Created</th></tr></thead><tbody>{filtered.map(c=><tr key={c.id}><td><div className="ops-person"><span className="ops-avatar" aria-hidden="true">{c.name?.slice(0,1).toUpperCase() || '?'}</span><div><strong>{c.name}</strong><small>@{c.username}{c.id===user?.id?' · You':''}</small></div></div></td><td><span>{c.email}</span><small>{c.phone || 'Phone not provided'}</small></td><td><span className="ops-badge">{c.isActive===true?'Active':c.isActive===false?'Inactive':'Status not provided'}</span></td><td>{c.createdAt?new Date(c.createdAt).toLocaleDateString():'Not provided'}</td></tr>)}</tbody></table></div>}
  </Panel>
  {showAddModal&&<Modal title="Create a school account" onClose={()=>{if(!submitting)setShowAddModal(false);}}><form className="ops-form" onSubmit={handleAddUser}><p className="ops-muted">Add a colleague with their own login. School details are copied from your current profile.</p><fieldset className="ops-fieldset" disabled={submitting}><legend className="ops-kicker">STAFF CONTACT</legend><div className="ops-field-grid"><label>Full Name / Staff Name *<input value={form.name} required minLength={2} autoComplete="name" onChange={e=>setForm({...form,name:e.target.value})}/></label><label>Staff Email Address *<input type="email" required value={form.email} autoComplete="email" onChange={e=>setForm({...form,email:e.target.value})}/></label><label>Phone / Mobile Number<input type="tel" value={form.phone} autoComplete="tel" onChange={e=>setForm({...form,phone:e.target.value})}/></label></div></fieldset><fieldset className="ops-fieldset" disabled={submitting}><legend className="ops-kicker">LOGIN DETAILS</legend><div className="ops-field-grid"><label>New Login User ID / Username *<input value={form.username} required minLength={3} autoComplete="off" onChange={e=>setForm({...form,username:e.target.value})}/><small>At least 3 characters</small></label><label>Login Password *<input type="password" value={form.password} required minLength={6} autoComplete="new-password" onChange={e=>setForm({...form,password:e.target.value})}/><small>At least 6 characters</small></label></div></fieldset>{error&&<div className="ops-alert" role="alert">{error}</div>}<div className="ops-form-actions"><button type="button" disabled={submitting} onClick={()=>setShowAddModal(false)}>Cancel</button><button className="primary" type="submit" disabled={submitting}>{submitting?'Creating account…':'Create user account'}</button></div></form></Modal>}
  </div>;
}
