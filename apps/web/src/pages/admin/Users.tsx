import React, { useEffect, useState, useMemo } from 'react';
import { api } from '../../lib/api';
import { useInvalidation } from '../../lib/invalidation';
import { Modal } from '../../components/Modal';
import { User } from '../../lib/auth';
import { PageHero, MetricStrip, Panel, EmptyState } from '../../components/Studio';
import '../../styles/admin-workspace.css';

const blankUser: Partial<User> & { password?: string } = {
  username: '',
  email: '',
  password: '',
  name: '',
  schoolName: '',
  district: '',
  state: '',
  phone: '',
  udiseCode: '',
  schoolType: 'Government',
  board: 'State Board',
  medium: 'Marathi',
  cityVillage: '',
  pinCode: '',
  establishedYear: '',
  address: '',
  principalName: '',
  principalPhone: '',
  principalEmail: '',
  role: 'USER',
  isActive: true,
};

export default function Users() {
  const [items, setItems] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [accountTypeFilter, setAccountTypeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [editing, setEditing] = useState<(Partial<User> & { id?: string; password?: string }) | null>(null);
  const [viewingUser, setViewingUser] = useState<User | null>(null);
  const [form, setForm] = useState<any>(blankUser);

  const loadUsers = () => {
    setLoading(true);
    setError('');
    api.get('/users')
      .then(r => setItems(r.data))
      .catch(err => setError(err.response?.data?.message || 'Could not load registered users.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadUsers();
  }, []);

  useInvalidation('users', loadUsers);

  const filteredUsers = useMemo(() => {
    return items.filter(u => {
      const q = searchTerm.toLowerCase();
      const matchesSearch = !q || (
        (u.name && u.name.toLowerCase().includes(q)) ||
        (u.username && u.username.toLowerCase().includes(q)) ||
        (u.email && u.email.toLowerCase().includes(q)) ||
        (u.schoolName && u.schoolName.toLowerCase().includes(q)) ||
        (u.district && u.district.toLowerCase().includes(q)) ||
        (u.udiseCode && u.udiseCode.toLowerCase().includes(q))
      );
      const matchesRole = roleFilter === 'ALL' || u.role === roleFilter;
      const matchesAccountType = accountTypeFilter === 'ALL' || u.accountType === accountTypeFilter;
      const matchesStatus = statusFilter === 'ALL' || 
        (statusFilter === 'ACTIVE' && u.isActive !== false) ||
        (statusFilter === 'INACTIVE' && u.isActive === false);

      return matchesSearch && matchesRole && matchesAccountType && matchesStatus;
    });
  }, [items, searchTerm, roleFilter, accountTypeFilter, statusFilter]);

  // Statistics
  const stats = useMemo(() => {
    const total = items.length;
    const schools = new Set(items.map(u => u.schoolName).filter(Boolean)).size;
    const admins = items.filter(u => u.role === 'ADMIN').length;
    const active = items.filter(u => u.isActive !== false).length;
    const students = items.filter(u => u.accountType === 'STUDENT').length;
    const schoolAccounts = items.filter(u => u.accountType !== 'STUDENT' && u.role !== 'ADMIN').length;
    return { total, schools, admins, active, students, schoolAccounts };
  }, [items]);

  async function saveUser(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true); setFormError('');
    try {
      if (editing && editing.id && editing.id !== 'new') {
        const { username, password, ...rest } = form;
        await api.put(`/users/${editing.id}`, {
          ...rest,
          ...(password ? { password } : {})
        });
      } else {
        await api.post('/users', form);
      }
      setEditing(null);
      setForm(blankUser);
      loadUsers();
    } catch (err: any) {
      setFormError(err.response?.data?.message || 'Failed to save user details.');
    } finally { setSaving(false); }
  }

  const openEdit = (user: User) => {
    setFormError('');
    setEditing(user);
    setForm({
      ...user,
      password: '',
      schoolType: user.schoolType || 'Government',
      board: user.board || 'State Board',
      medium: user.medium || 'Marathi',
      role: user.role || 'USER',
      isActive: user.isActive !== false
    });
  };

  const openAdd = () => {
    setFormError('');
    setEditing({ id: 'new' });
    setForm(blankUser);
  };

  async function toggleActive(user: User) {
    if (!window.confirm(`${user.isActive === false ? 'Reactivate' : 'Deactivate'} ${user.name}?`)) return;
    try { await api.put(`/users/${user.id}`, { isActive: user.isActive === false }); loadUsers(); }
    catch (err: any) { setError(err.response?.data?.message || 'Could not update account status.'); }
  }

  async function deleteUser(user: User) {
    if (!user.deletion?.allowed) {
      setError(user.deletion?.reason || 'This account cannot be deleted. Deactivate or archive it instead.');
      return;
    }
    if (!window.confirm(`Permanently delete ${user.name}? This is only allowed when the account has no dependent records or history.`)) return;
    try { await api.delete(`/users/${user.id}`); loadUsers(); }
    catch (err: any) { setError(err.response?.data?.message || 'Could not delete account. Deactivate or archive it instead.'); }
  }

  return (
    <div className="admin-workspace">
      <PageHero eyebrow="Administration / school directory" title="People behind the programme." description="Manage school registrations, coordinator profiles and the accounts that connect each institution to Science on Wheel." actions={<button className="primary" onClick={openAdd}>+ Add user</button>} />
      <MetricStrip items={[{label:'Registered accounts',value:loading ? '—' : stats.total},{label:'School accounts',value:loading ? '—' : stats.schoolAccounts},{label:'Student accounts',value:loading ? '—' : stats.students},{label:'Administrators',value:loading ? '—' : stats.admins}]} />
      {error && <div className="error" role="alert">{error} <button onClick={loadUsers}>Retry</button></div>}
      <div className="admin-catalog-layout">
      <Panel title="Find a profile" className="admin-filter-rail">
          <label>Search directory
            <input
              type="text"
              placeholder="🔍 Search name, email, school, UDISE, district..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              style={{ width: '100%', padding: '10px 14px', borderRadius: '10px', border: '1px solid var(--border-light)' }}
            />
          </label>
          <label>Account role
            <select
              value={roleFilter}
              onChange={e => setRoleFilter(e.target.value)}
              style={{ padding: '9px 12px', borderRadius: '10px', border: '1px solid var(--border-light)', background: 'var(--surface)' }}
            >
              <option value="ALL">All Roles</option>
              <option value="USER">User</option>
              <option value="ADMIN">Admin</option>
            </select>
          </label><label>Account status
            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              style={{ padding: '9px 12px', borderRadius: '10px', border: '1px solid var(--border-light)', background: 'var(--surface)' }}
            >
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>
           </label><label>Account type
             <select value={accountTypeFilter} onChange={e => setAccountTypeFilter(e.target.value)}><option value="ALL">All account types</option><option value="SCHOOL">School account</option><option value="STUDENT">Student account</option></select>
           </label>
         <button onClick={() => { setSearchTerm(''); setRoleFilter('ALL'); setAccountTypeFilter('ALL'); setStatusFilter('ALL'); }}>Reset filters</button>
        <p className="admin-status">Open a profile to review school details, principal contacts and event registrations.</p>
      </Panel>
      <Panel title="Account directory" subtitle={loading ? 'Loading profiles…' : `${filteredUsers.length} matching profiles`}>
      <div className="table-card">
        {loading ? (
          <p role="status">Loading registered user profiles…</p>
        ) : filteredUsers.length === 0 ? (
          <EmptyState title="No matching accounts" description="Adjust the search and filters or add a new user." />
        ) : (
          <table>
            <thead>
              <tr>
                <th>User Details</th>
                <th>School & UDISE</th>
                <th>District / State</th>
                <th>Contact</th>
                <th>Role</th>
                <th>Account type</th>
                <th>Registrations</th>
                <th>Joined</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredUsers.map(u => (
                <tr key={u.id}>
                  <td>
                    <strong>{u.name}</strong>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>@{u.username} • {u.email}</div>
                  </td>
                   <td>
                    <strong>{u.schoolName || '—'}</strong>
                    {u.udiseCode && <div style={{ fontSize: '11px', color: '#67e8f9', fontWeight: 600 }}>UDISE: {u.udiseCode}</div>}
                  </td>
                  <td>
                    {u.district || u.state ? `${u.district || ''}${u.district && u.state ? ', ' : ''}${u.state || ''}` : '—'}
                  </td>
                  <td>
                    {u.phone || '—'}
                    {u.principalName && (
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                        Principal: {u.principalName}
                      </div>
                    )}
                  </td>
                   <td>
                     <span className={`pill ${u.role === 'ADMIN' ? 'admin' : ''}`} style={{ background: u.role === 'ADMIN' ? '#2b2148' : '#12334a', color: u.role === 'ADMIN' ? '#c4b5fd' : '#67e8f9' }}>
                       {u.role}
                     </span>
                   </td>
                   <td><span className="pill">{u.role === 'ADMIN' ? 'Administrator' : u.accountType === 'STUDENT' ? 'Student account' : 'School account'}</span></td>
                  <td>
                    <span className="pill" style={{ background: 'var(--surface-raised)', color: 'var(--text-main)' }}>
                      {(u.registrations?.length || 0)} Event{(u.registrations?.length || 0) === 1 ? '' : 's'}
                    </span>
                  </td>
                  <td style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                    {u.createdAt ? new Date(u.createdAt).toLocaleDateString() : '—'}
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <div className="actions" style={{ justifyContent: 'flex-end' }}>
                      <button onClick={() => setViewingUser(u)} style={{ background: '#12334a', borderColor: 'var(--border-light)', color: '#67e8f9' }}>
                        View Details
                      </button>
                       <button onClick={() => openEdit(u)}>
                         Edit
                       </button>
                        <button className={u.isActive === false ? '' : 'danger'} onClick={() => void toggleActive(u)}>
                          {u.isActive === false ? 'Reactivate' : 'Deactivate'}
                        </button>
                        {u.deletion?.allowed && <button className="danger" onClick={() => void deleteUser(u)}>Delete</button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      </Panel>
      </div>

      {/* VIEW USER REGISTRATION DETAILS MODAL */}
      {viewingUser && (
        <Modal title={`Registration Profile — ${viewingUser.name}`} onClose={() => setViewingUser(null)}>
          <div style={{ display: 'grid', gap: '20px' }}>
            {/* Header Badge Card */}
            <div style={{ background: 'var(--surface-soft)', padding: '16px', borderRadius: '12px', border: '1px solid var(--border-light)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '18px' }}>{viewingUser.name}</h3>
                <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>@{viewingUser.username} | {viewingUser.email}</span>
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <span className="pill" style={{ background: viewingUser.role === 'ADMIN' ? '#2b2148' : '#12334a', color: viewingUser.role === 'ADMIN' ? '#c4b5fd' : '#67e8f9' }}>
                  {viewingUser.role}
                </span>
                <span className="pill" style={{ background: viewingUser.isActive !== false ? '#12382e' : '#3b2038', color: viewingUser.isActive !== false ? '#6ee7b7' : '#f9a8d4' }}>
                  {viewingUser.isActive !== false ? 'Active Account' : 'Inactive'}
                </span>
              </div>
            </div>

            {/* School Registration Details Grid */}
            <div>
              <h4 style={{ margin: '0 0 10px', color: 'var(--text-main)', borderBottom: '2px solid var(--border-light)', paddingBottom: '6px' }}>
                🏫 Official School Details
              </h4>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap: '12px', fontSize: '14px' }}>
                <div><strong>School Name:</strong> <br/>{viewingUser.schoolName || 'Not specified'}</div>
                <div><strong>UDISE Code:</strong> <br/>{viewingUser.udiseCode || '—'}</div>
                <div><strong>School Type:</strong> <br/>{viewingUser.schoolType || '—'}</div>
                <div><strong>Board:</strong> <br/>{viewingUser.board || '—'}</div>
                <div><strong>Medium of Instruction:</strong> <br/>{viewingUser.medium || '—'}</div>
                <div><strong>Established Year:</strong> <br/>{viewingUser.establishedYear || '—'}</div>
                <div><strong>District:</strong> <br/>{viewingUser.district || '—'}</div>
                <div><strong>State:</strong> <br/>{viewingUser.state || '—'}</div>
                <div><strong>City / Village:</strong> <br/>{viewingUser.cityVillage || '—'}</div>
                <div><strong>PIN Code:</strong> <br/>{viewingUser.pinCode || '—'}</div>
                <div style={{ gridColumn: '1 / -1' }}>
                  <strong>School Address:</strong> <br/>{viewingUser.address || '—'}
                </div>
              </div>
            </div>

            {/* Principal & Contact Information */}
            <div>
              <h4 style={{ margin: '0 0 10px', color: 'var(--text-main)', borderBottom: '2px solid var(--border-light)', paddingBottom: '6px' }}>
                👤 Principal & Contact Information
              </h4>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap: '12px', fontSize: '14px' }}>
                <div><strong>Principal Name:</strong> <br/>{viewingUser.principalName || '—'}</div>
                <div><strong>Principal Mobile:</strong> <br/>{viewingUser.principalPhone || '—'}</div>
                <div><strong>Principal Email:</strong> <br/>{viewingUser.principalEmail || '—'}</div>
                <div><strong>School Contact Phone:</strong> <br/>{viewingUser.phone || '—'}</div>
                <div><strong>School Email:</strong> <br/>{viewingUser.email || '—'}</div>
              </div>
            </div>

            {/* Event Registrations */}
            <div>
              <h4 style={{ margin: '0 0 10px', color: 'var(--text-main)', borderBottom: '2px solid var(--border-light)', paddingBottom: '6px' }}>
                📅 Science on Wheel Event Registrations ({viewingUser.registrations?.length || 0})
              </h4>
              {viewingUser.registrations && viewingUser.registrations.length > 0 ? (
                <div style={{ display: 'grid', gap: '8px' }}>
                  {viewingUser.registrations.map((r: any) => (
                    <div key={r.id} style={{ padding: '10px 14px', borderRadius: '8px', background: 'var(--surface-raised)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <strong>{r.event?.title || 'Science Event'}</strong>
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                          Registered on: {new Date(r.createdAt).toLocaleDateString()}
                          {r.event?.scheduledDate && ` • Event Date: ${new Date(r.event.scheduledDate).toLocaleDateString()}`}
                        </div>
                      </div>
                      <span className="pill" style={{
                        background: r.status === 'APPROVED' ? '#12382e' : r.status === 'REJECTED' ? '#3b2038' : '#3b2b16',
                        color: r.status === 'APPROVED' ? '#6ee7b7' : r.status === 'REJECTED' ? '#f9a8d4' : '#fcd34d'
                      }}>
                        {r.status || 'PENDING'}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ fontSize: '13px', color: 'var(--text-muted)', fontStyle: 'italic' }}>
                  No event registrations recorded for this user yet.
                </div>
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
              <button onClick={() => { setViewingUser(null); openEdit(viewingUser); }} className="primary">
                Edit User Details
              </button>
              <button onClick={() => setViewingUser(null)}>Close</button>
            </div>
          </div>
        </Modal>
      )}

      {/* EDIT / ADD USER MODAL */}
      {editing && (
        <Modal title={editing.id === 'new' ? 'Add New Registered User' : `Edit User — ${editing.name || ''}`} onClose={() => { if (!saving) setEditing(null); }}>
          <form className="modal-form" onSubmit={saveUser} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            {formError && <div className="error" role="alert">{formError}</div>}
            <h4 style={{ gridColumn: '1 / -1', margin: '10px 0 0', color: 'var(--text-main)' }}>Account & Credentials</h4>
            
            <label>
              Account Username *
              <input
                type="text"
                value={form.username || ''}
                onChange={e => setForm({ ...form, username: e.target.value })}
                required
                disabled={editing.id !== 'new'}
              />
            </label>

            <label>
              Full Name / School Contact *
              <input
                type="text"
                value={form.name || ''}
                onChange={e => setForm({ ...form, name: e.target.value })}
                required
              />
            </label>

            <label>
              Email Address *
              <input
                type="email"
                value={form.email || ''}
                onChange={e => setForm({ ...form, email: e.target.value })}
                required
              />
            </label>

            <label>
              Password {editing.id !== 'new' && '(leave blank to keep unchanged)'}
              <input
                type="password"
                value={form.password || ''}
                onChange={e => setForm({ ...form, password: e.target.value })}
                required={editing.id === 'new'}
              />
            </label>

            <label>
              Role
              <select value={form.role || 'USER'} onChange={e => setForm({ ...form, role: e.target.value })}>
                <option value="USER">USER</option>
                <option value="ADMIN">ADMIN</option>
              </select>
            </label>

            <label>Account type<select value={form.accountType || 'SCHOOL'} onChange={e => setForm({ ...form, accountType: e.target.value })}><option value="SCHOOL">School account</option><option value="STUDENT">Student account</option></select></label>

            <label>Account status<select value={form.isActive === false ? 'inactive' : 'active'} onChange={e => setForm({ ...form, isActive: e.target.value === 'active' })}><option value="active">Active</option><option value="inactive">Inactive</option></select></label>

            <label>
              Account Phone
              <input
                type="text"
                value={form.phone || ''}
                onChange={e => setForm({ ...form, phone: e.target.value })}
                placeholder="0712 123 4567"
              />
            </label>

            <h4 style={{ gridColumn: '1 / -1', margin: '15px 0 0', color: 'var(--text-main)' }}>School Information</h4>

            <label>
              School Name
              <input
                type="text"
                value={form.schoolName || ''}
                onChange={e => setForm({ ...form, schoolName: e.target.value })}
                placeholder="e.g. Ramdeobaba Public School"
              />
            </label>

            <label>
              UDISE Code
              <input
                type="text"
                value={form.udiseCode || ''}
                onChange={e => setForm({ ...form, udiseCode: e.target.value })}
                placeholder="11 digits (e.g. 27012345678)"
              />
            </label>

            <label>
              School Type
              <select value={form.schoolType || 'Government'} onChange={e => setForm({ ...form, schoolType: e.target.value })}>
                <option value="Government">Government</option>
                <option value="Private Aided">Private Aided</option>
                <option value="Private Unaided">Private Unaided</option>
                <option value="Autonomous">Autonomous</option>
                <option value="Other">Other</option>
              </select>
            </label>

            <label>
              Board of Education
              <select value={form.board || 'State Board'} onChange={e => setForm({ ...form, board: e.target.value })}>
                <option value="State Board">State Board</option>
                <option value="CBSE">CBSE</option>
                <option value="ICSE">ICSE</option>
                <option value="IB">IB</option>
                <option value="Other">Other</option>
              </select>
            </label>

            <label>
              Medium of Instruction
              <select value={form.medium || 'Marathi'} onChange={e => setForm({ ...form, medium: e.target.value })}>
                <option value="Marathi">Marathi</option>
                <option value="English">English</option>
                <option value="Hindi">Hindi</option>
                <option value="Other">Other</option>
              </select>
            </label>

            <label>
              Established Year
              <input
                type="text"
                value={form.establishedYear || ''}
                onChange={e => setForm({ ...form, establishedYear: e.target.value })}
                placeholder="e.g. 1998"
              />
            </label>

            <label>
              District
              <input
                type="text"
                value={form.district || ''}
                onChange={e => setForm({ ...form, district: e.target.value })}
                placeholder="e.g. Nagpur"
              />
            </label>

            <label>
              State
              <input
                type="text"
                value={form.state || ''}
                onChange={e => setForm({ ...form, state: e.target.value })}
                placeholder="e.g. Maharashtra"
              />
            </label>

            <label>
              City / Village
              <input
                type="text"
                value={form.cityVillage || ''}
                onChange={e => setForm({ ...form, cityVillage: e.target.value })}
                placeholder="e.g. Nagpur"
              />
            </label>

            <label>
              PIN Code
              <input
                type="text"
                value={form.pinCode || ''}
                onChange={e => setForm({ ...form, pinCode: e.target.value })}
                placeholder="e.g. 440001"
              />
            </label>

            <label style={{ gridColumn: '1 / -1' }}>
              Complete School Address
              <textarea
                value={form.address || ''}
                onChange={e => setForm({ ...form, address: e.target.value })}
                placeholder="Complete official school address"
              />
            </label>

            <h4 style={{ gridColumn: '1 / -1', margin: '15px 0 0', color: 'var(--text-main)' }}>Principal / Head of School Details</h4>

            <label>
              Principal Name
              <input
                type="text"
                value={form.principalName || ''}
                onChange={e => setForm({ ...form, principalName: e.target.value })}
                placeholder="Mr./Mrs. Principal Name"
              />
            </label>

            <label>
              Principal Mobile
              <input
                type="text"
                value={form.principalPhone || ''}
                onChange={e => setForm({ ...form, principalPhone: e.target.value })}
                placeholder="+91 9876543210"
              />
            </label>

            <label style={{ gridColumn: '1 / -1' }}>
              Principal Email
              <input
                type="email"
                value={form.principalEmail || ''}
                onChange={e => setForm({ ...form, principalEmail: e.target.value })}
                placeholder="principal@school.edu"
              />
            </label>

            <div style={{ gridColumn: '1 / -1', marginTop: '15px', display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button type="button" disabled={saving} onClick={() => setEditing(null)}>Cancel</button>
              <button type="submit" className="primary" disabled={saving}>{saving ? 'Saving user…' : 'Save user details'}</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
