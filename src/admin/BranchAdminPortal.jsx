import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity, AlertTriangle, ArrowDownRight, ArrowRight, ArrowUpRight, Bell, BriefcaseBusiness,
  CalendarDays, Check, ChevronDown, ClipboardList, CreditCard, Dumbbell, FileText, Gauge,
  LayoutDashboard, LogOut, Menu, Moon, Package, PanelLeftClose, PanelLeftOpen, Plus, Search, Settings, ShieldCheck, Sun,
  TicketCheck, Users, Wallet, Wrench, X,
} from 'lucide-react';
import './branch-admin.css';
import NotificationMenu from '../shared/NotificationMenu';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || 'https://rightweigh-core-api.onrender.com').replace(/\/$/, '');
const TOKEN_KEY = 'rightweigh-branch-admin-token';
async function request(path, { branchId, ...options } = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const token = localStorage.getItem(TOKEN_KEY);
  const headers = { Accept: 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(branchId ? { 'X-Branch-ID': String(branchId) } : {}), ...options.headers };
  const response = await fetch(`${API_BASE}${path}`, { ...options, method, headers });
  if (!response.ok) { const data = await response.json().catch(() => ({})); throw new Error(data.message || Object.values(data.errors || {}).flat()[0] || `Request failed (${response.status})`); }
  if (response.status === 204) return null;
  try { return await response.json(); } catch { throw new Error('The member service returned an invalid response. Check the API deployment.'); }
}

const sections = [
  { title: 'OVERVIEW', items: [['Dashboard', LayoutDashboard], ['Activity & tasks', ClipboardList]] },
  { title: 'CRM', items: [['Leads', Users], ['Trial bookings', CalendarDays]] },
  { title: 'MEMBERSHIP', items: [['Members', Users], ['Membership plans', CreditCard]] },
  { title: 'OPERATIONS', items: [['Attendance', Activity], ['Trainer allocations', Dumbbell], ['Inventory', Package], ['Equipment', Wrench]] },
  { title: 'FINANCE & SERVICE', items: [['Expenses', Wallet], ['Announcements', Bell], ['Support tickets', TicketCheck], ['Audit history', ShieldCheck], ['Reports', FileText]] },
];
const apiByScreen = {
  'Activity & tasks': '/tasks', Leads: '/leads', 'Trial bookings': '/trials', Members: '/members',
  'Membership plans': '/plans', Attendance: '/attendance', Inventory: '/products', Expenses: '/expenses',
  Equipment: '/equipment', Announcements: '/announcements', 'Support tickets': '/support', 'Audit history': '/audit-logs',
  'Trainer allocations': '/trainer-assignments',
};
const columns = {
  'Activity & tasks': [['title', 'Task'], ['priority', 'Priority'], ['status', 'Status'], ['due_on', 'Due']],
  Leads: [['name', 'Name'], ['phone', 'Phone'], ['source', 'Source'], ['stage', 'Stage'], ['follow_up_at', 'Follow-up']],
  'Trial bookings': [['guest_name', 'Guest'], ['guest_phone', 'Phone'], ['starts_at', 'Visit'], ['status', 'Status']],
  Members: [['member_code', 'Member ID'], ['name', 'Name'], ['email', 'Email'], ['phone', 'Phone'], ['created_at', 'Joined']],
  'Membership plans': [['name', 'Plan'], ['validity_days', 'Days'], ['visit_limit', 'Visits'], ['price_paise', 'Price'], ['is_available', 'Available']],
  'Trainer allocations': [['trainer_name', 'Trainer'], ['member_name', 'Member'], ['member_code', 'Member ID'], ['started_at', 'Assigned'], ['status', 'Status']],
  Attendance: [['member_name', 'Member'], ['member_code', 'Member ID'], ['checked_in_at', 'Check-in'], ['checked_out_at', 'Check-out'], ['source', 'Source']],
  Inventory: [['sku', 'SKU'], ['name', 'Product'], ['category', 'Category'], ['quantity_on_hand', 'On hand'], ['reorder_level', 'Reorder at'], ['unit_price', 'Price']],
  Expenses: [['category', 'Category'], ['description', 'Description'], ['amount', 'Amount'], ['spent_on', 'Date'], ['status', 'Status'], ['reference', 'Reference']],
  Equipment: [['asset_tag', 'Asset tag'], ['name', 'Equipment'], ['location', 'Location'], ['status', 'Status'], ['warranty_until', 'Warranty']],
  Announcements: [['title', 'Title'], ['audience', 'Audience'], ['published_at', 'Published'], ['expires_at', 'Expires']],
  'Support tickets': [['subject', 'Subject'], ['priority', 'Priority'], ['status', 'Status'], ['created_at', 'Created']],
  'Audit history': [['actor_name', 'By'], ['action', 'Action'], ['entity_type', 'Record'], ['created_at', 'Time']],
};
const permissionForScreen = {
  Dashboard: 'dashboard.read', 'Activity & tasks': 'tasks.read', Leads: 'leads.read',
  'Trial bookings': 'trials.read', Members: 'members.read', 'Membership plans': 'plans.read',
  Attendance: 'attendance.read', 'Trainer allocations': 'trainer_assignments.read', Inventory: 'inventory.read',
  Equipment: 'equipment.read', Expenses: 'finance.read', Announcements: 'communications.read',
  'Support tickets': 'support.read', 'Audit history': 'audit.read', Reports: 'reports.read',
};
const writePermissionForScreen = {
  'Activity & tasks': 'tasks.write', Leads: 'leads.write', 'Trial bookings': 'trials.write',
  'Membership plans': 'plans.write', Attendance: 'attendance.override', Members: 'plans.write',
  'Trainer allocations': 'trainer_assignments.write', Inventory: 'inventory.write',
  Equipment: 'equipment.write', Expenses: 'finance.expenses.write',
  Announcements: 'communications.write', 'Support tickets': 'support.write',
};

function dateText(value) { if (!value) return '—'; const date = new Date(value); return Number.isNaN(date.valueOf()) ? value : date.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: value.includes?.(':') ? 'short' : undefined }); }
function money(value, paise = false) { if (value == null || value === '') return '—'; const amount = Number(value) / (paise ? 100 : 1); return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount); }

function listPayload(value) {
  if (Array.isArray(value)) return value;
  if (Array.isArray(value?.data)) return value.data;
  if (Array.isArray(value?.data?.data)) return value.data.data;
  return [];
}
export default function BranchAdminPortal() {
  const [admin, setAdmin] = useState(null); const [branches, setBranches] = useState([]); const [branchId, setBranchId] = useState('');
  const [screen, setScreen] = useState('Dashboard'); const [dashboard, setDashboard] = useState(null); const [rows, setRows] = useState([]);
  const [search, setSearch] = useState(''); const [theme, setTheme] = useState(() => localStorage.getItem('rightweigh-admin-theme-v2') || 'light');
  const [login, setLogin] = useState({ login: '', password: '' }); const [loading, setLoading] = useState(true); const [busy, setBusy] = useState(false);
  const [error, setError] = useState(''); const [notice, setNotice] = useState(''); const [modal, setModal] = useState(''); const [form, setForm] = useState({}); const [assignmentOptions, setAssignmentOptions] = useState({ trainers: [], members: [], plans: [] }); const [sidebarOpen, setSidebarOpen] = useState(false); const [sidebarPinned, setSidebarPinned] = useState(() => localStorage.getItem('rightweigh-admin-sidebar') !== 'auto'); const [sidebarHovered, setSidebarHovered] = useState(false);
  const [preferencesOpen, setPreferencesOpen] = useState(false);
  const [announcementNotifications, setAnnouncementNotifications] = useState([]);
  const currentBranch = branches.find(item => String(item.id) === branchId);
  const activePermissions = currentBranch?.permissions || [];
  const hasPermission = permission => activePermissions.includes(permission);
  const visibleSections = sections.map(section => ({ ...section, items: section.items.filter(([label]) => hasPermission(permissionForScreen[label])) })).filter(section => section.items.length > 0);
  const canCreate = hasPermission(writePermissionForScreen[screen]);
  useEffect(() => { document.documentElement.dataset.adminTheme = theme; localStorage.setItem('rightweigh-admin-theme-v2', theme); }, [theme]);
  useEffect(() => { localStorage.setItem('rightweigh-admin-sidebar', sidebarPinned ? 'pinned' : 'auto'); }, [sidebarPinned]);
  const loadIdentity = useCallback(async () => {
    setLoading(true);
    if (!localStorage.getItem(TOKEN_KEY)) { setAdmin(null); setLoading(false); return; }
    try { const data = await request('/api/v1/admin/me'); const safeAdmin = { ...(data.admin || {}), name: data.admin?.name || data.admin?.email || 'Branch administrator', email: data.admin?.email || '' }; setAdmin(safeAdmin); setBranches(data.branches || []); setBranchId(String(data.active_branch_id || data.branches?.[0]?.id || '')); }
    catch (e) { setAdmin(null); setError(e.message); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { loadIdentity(); }, [loadIdentity]);
  const loadDashboard = useCallback(async () => { if (!branchId) return; try { setDashboard(await request('/api/v1/admin/dashboard', { branchId })); } catch (e) { setError(e.message); } }, [branchId]);
  const loadRows = useCallback(async (name = screen) => {
    if (!branchId || !apiByScreen[name]) return;
    try {
      if (name === 'Trainer allocations') {
        const [assignments, trainers, members] = await Promise.all([
          request('/api/v1/admin/trainer-assignments', { branchId }), request('/api/v1/admin/trainers', { branchId }), request('/api/v1/admin/members', { branchId }),
        ]);
        setRows(listPayload(assignments));
        setAssignmentOptions({ trainers: listPayload(trainers), members: listPayload(members), plans: [] });
        return;
      }
      const endpoint = name === 'Reports' ? '/reports/attendance' : apiByScreen[name];
      const result = await request(`/api/v1/admin${endpoint}`, { branchId });
      setRows(listPayload(result));
    } catch (e) { setRows([]); setError(e.message); }
  }, [branchId, screen]);
  useEffect(() => { if (!admin || !branchId) return; setError(''); loadDashboard(); loadRows(screen); }, [admin, branchId, screen, loadDashboard, loadRows]);
  useEffect(() => { if (admin && screen !== 'Dashboard' && !hasPermission(permissionForScreen[screen])) { setScreen('Dashboard'); setError(''); } }, [admin, branchId, branches, screen]);
  const filteredRows = useMemo(() => rows.filter(row => JSON.stringify(row).toLowerCase().includes(search.toLowerCase())), [rows, search]);
  const signIn = async event => { event.preventDefault(); setBusy(true); setError(''); try { const result = await request('/api/v1/admin/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(login) }); localStorage.setItem(TOKEN_KEY, result.token); await loadIdentity(); } catch (e) { setError(e.message); } finally { setBusy(false); } };
  const signOut = async () => { try { await request('/api/v1/admin/auth/logout', { method: 'POST', branchId }); } finally { localStorage.removeItem(TOKEN_KEY); setAdmin(null); setDashboard(null); } };
  const loadNotifications = async () => {
    if (!branchId || localStorage.getItem('rightweigh-admin-notifications') === 'off' || !hasPermission('communications.read')) { setAnnouncementNotifications([]); return; }
    try { const result = await request('/api/v1/admin/announcements', { branchId }); setAnnouncementNotifications((Array.isArray(result) ? result : result.data || []).filter(item => !item.expires_at || new Date(item.expires_at) >= new Date()).slice(0, 8)); }
    catch { setAnnouncementNotifications([]); }
  };
  const createConfig = async () => {
    const configs = {
      Leads: ['lead', { name: '', email: '', phone: '', source: 'walk_in', notes: '', follow_up_at: '' }],
      'Trial bookings': ['trial', { guest_name: '', guest_email: '', guest_phone: '', starts_at: '', notes: '' }],
      'Membership plans': ['plan', { name: '', description: '', validity_days: 30, visit_limit: '', personal_training_credits: 0, price_paise: 0, is_available: true }],
      'Activity & tasks': ['task', { title: '', description: '', priority: 'normal', due_on: '' }],
      'Trainer allocations': ['assignment', { trainer_id: '', member_id: '' }],
      Inventory: ['product', { sku: '', name: '', category: '', unit_price: 0, reorder_level: 0 }],
      Expenses: ['expense', { category: '', description: '', amount: '', spent_on: new Date().toISOString().slice(0, 10), reference: '' }],
      Equipment: ['equipment', { asset_tag: '', name: '', location: '', purchased_on: '', warranty_until: '' }],
      Announcements: ['announcement', { title: '', body: '', audience: 'members' }],
      'Support tickets': ['support', { subject: '', description: '', priority: 'normal' }],
    };
    const config = configs[screen]; if (config) { setForm(config[1]); setModal(config[0]); setError(''); }
    if (screen === 'Members') { try { const [members, plans] = await Promise.all([request('/api/v1/admin/members', { branchId }), request('/api/v1/admin/plans', { branchId })]); const memberRows = listPayload(members).length ? listPayload(members) : rows; setAssignmentOptions(current => ({ ...current, members: memberRows, plans: listPayload(plans) })); setForm({ member_id: '', membership_plan_id: '', starts_on: new Date().toISOString().slice(0, 10) }); setModal('membership'); } catch (e) { setAssignmentOptions(current => ({ ...current, members: rows })); setForm({ member_id: '', membership_plan_id: '', starts_on: new Date().toISOString().slice(0, 10) }); setModal('membership'); setError(e.message); } }
  };
  const submitForm = async event => {
    event.preventDefault(); setBusy(true); setError('');
    const endpoints = { trainer: '/trainers', lead: '/leads', trial: '/trials', plan: '/plans', task: '/tasks', assignment: '/trainer-assignments', membership: '/memberships', product: '/products', expense: '/expenses', equipment: '/equipment', announcement: '/announcements', support: '/support' };
    try {
      const payload = { ...form };
      if (modal === 'lead' && !payload.follow_up_at) delete payload.follow_up_at;
      if (modal === 'trial' && payload.starts_at) payload.starts_at = new Date(payload.starts_at).toISOString();
      if (modal === 'plan') { payload.validity_days = Number(payload.validity_days); payload.visit_limit = payload.visit_limit ? Number(payload.visit_limit) : null; payload.personal_training_credits = Number(payload.personal_training_credits || 0); payload.price_paise = Math.round(Number(payload.price_paise || 0) * 100); payload.is_available = Boolean(payload.is_available); }
      if (modal === 'product') { payload.unit_price = Number(payload.unit_price || 0); payload.reorder_level = Number(payload.reorder_level || 0); }
      if (modal === 'expense') payload.amount = Number(payload.amount);
      if (modal === 'membership') { payload.member_id = Number(payload.member_id); payload.membership_plan_id = Number(payload.membership_plan_id); }
      await request(`/api/v1/admin${endpoints[modal]}`, { method: 'POST', branchId, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      setNotice(modal === 'trainer' ? 'Trainer account created successfully.' : 'Saved successfully.'); setModal(''); setForm({}); await loadRows(screen); await loadDashboard();
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  };
  const editRecord = row => { if (screen !== 'Membership plans') return; setForm({ name: row.name || '', description: row.description || '', validity_days: row.validity_days || 30, visit_limit: row.visit_limit || '', personal_training_credits: row.personal_training_credits || 0, price_paise: Number(row.price_paise || 0) / 100, is_available: Boolean(row.is_available) }); setModal('edit-plan'); };
  const saveEdit = async event => { event.preventDefault(); setBusy(true); setError(''); try { const payload = { ...form, validity_days: Number(form.validity_days), visit_limit: form.visit_limit ? Number(form.visit_limit) : null, personal_training_credits: Number(form.personal_training_credits || 0), price_paise: Math.round(Number(form.price_paise || 0) * 100), is_available: Boolean(form.is_available) }; await request(`/api/v1/admin/plans/${form.id}`, { method: 'PATCH', branchId, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }); setNotice('Updated successfully.'); setModal(''); await loadRows(screen); } catch (e) { setError(e.message); } finally { setBusy(false); } };
  const deleteRecord = async row => { if (screen !== 'Membership plans' || !window.confirm(`Delete membership plan “${row.name}”?`)) return; setBusy(true); setError(''); try { await request(`/api/v1/admin/plans/${row.id}`, { method: 'DELETE', branchId }); setNotice('Deleted successfully.'); await loadRows(screen); } catch (e) { setError(e.message); } finally { setBusy(false); } };
  const updateStatus = async (row, value) => {
    const config = screen === 'Leads' ? [`/leads/${row.id}`, { stage: value }] : screen === 'Trial bookings' ? [`/trials/${row.id}`, { status: value }] : screen === 'Activity & tasks' ? [`/tasks/${row.id}`, { status: value }] : screen === 'Trainer allocations' ? [`/trainer-assignments/${row.id}`, { status: value }] : null;
    if (!config) return;
    try { await request(`/api/v1/admin${config[0]}`, { method: 'PATCH', branchId, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(config[1]) }); setNotice('Updated.'); await loadRows(screen); await loadDashboard(); }
    catch (e) { setError(e.message); }
  };
  const recordStock = async product => { const raw = window.prompt(`Quantity to receive for ${product.name}`); if (!raw) return; const quantity = Number(raw); if (!Number.isInteger(quantity) || quantity <= 0) { setError('Enter a positive whole number.'); return; } try { await request('/api/v1/admin/stock-movements', { method: 'POST', branchId, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ product_id: product.id, quantity_delta: quantity, movement_type: 'receipt', reference: 'Branch stock receipt' }) }); setNotice('Stock receipt recorded.'); await loadRows(screen); await loadDashboard(); } catch (e) { setError(e.message); } };
  const recordAttendance = async member => { const reason = window.prompt(`Reason for manual check-in: ${member.name}`); if (!reason) return; try { await request('/api/v1/admin/attendance/check-in', { method: 'POST', branchId, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ member_id: member.id, reason }) }); setNotice('Manual check-in recorded and added to audit history.'); await loadRows(screen); await loadDashboard(); } catch (e) { setError(e.message); } };
  const openMaintenance = equipment => { setForm({ equipment_id: equipment.id, title: '', description: '', priority: 'normal', scheduled_for: '' }); setModal('maintenance'); };
  const submitMaintenance = async event => { event.preventDefault(); setBusy(true); try { const data = { ...form }; delete data.equipment_id; await request('/api/v1/admin/maintenance', { method: 'POST', branchId, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) }); setNotice('Maintenance ticket opened.'); setModal(''); await loadRows(screen); } catch (e) { setError(e.message); } finally { setBusy(false); } };
  const pageTitle = screen === 'Dashboard' ? 'Branch at a glance.' : screen;
  const sidebarCollapsed = !sidebarPinned && !sidebarHovered;
  const branchName = branches.find(item => String(item.id) === branchId)?.name || 'Assigned branch';
  if (loading) return <div className="rw-admin-loading"><span className="rw-admin-mark">RW</span><p>Preparing your branch workspace…</p></div>;
  if (!admin) return <main className="rw-admin-login"><div className="rw-login-art"><span className="rw-art-orbit orbit-one"/><span className="rw-art-orbit orbit-two"/><div className="rw-art-core"><Activity size={46}/><span>MOVE<br/>WITH PURPOSE</span></div><div className="rw-art-note">RIGHTWEIGH / BRANCH OPERATIONS</div></div><section className="rw-login-panel"><a className="rw-admin-brand" href="/"><img src="/rightweigh-logo.png" alt="Rightweigh"/></a><span className="rw-eyebrow">SECURE BRANCH WORKSPACE</span><h1>Good work<br/><em>starts here.</em></h1><p>Sign in with an authorized Rightweigh Branch Admin account.</p>{error && <div className="rw-admin-alert" role="alert">{error}</div>}<form onSubmit={signIn}><label>Email or phone<input autoComplete="username" value={login.login} onChange={e => setLogin({ ...login, login: e.target.value })} required placeholder="Your work email or phone"/></label><label>Password<input type="password" autoComplete="current-password" value={login.password} onChange={e => setLogin({ ...login, password: e.target.value })} required placeholder="Your password"/></label><button className="rw-primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in to branch admin'} <ArrowRight size={17}/></button></form><small>Branch access is granted by an authorized administrator. Public sign-up is disabled.</small><a className="rw-back-home" href="/">← Back to Rightweigh</a></section></main>;

  return <div className={`rw-admin-app ${theme === 'light' ? 'rw-admin-light' : ''} ${sidebarCollapsed ? 'sidebar-collapsed' : ''} ${!sidebarPinned ? 'sidebar-auto' : ''}`}>
    {sidebarOpen && <button className="rw-mobile-shade" aria-label="Close navigation" onClick={() => setSidebarOpen(false)}/>}
    <aside onMouseEnter={() => setSidebarHovered(true)} onMouseLeave={() => setSidebarHovered(false)} className={`rw-admin-sidebar ${sidebarOpen ? 'is-open' : ''} ${sidebarCollapsed ? 'is-collapsed' : ''}`}><a className="rw-admin-brand" href="/" title="Rightweigh Branch Admin"><img src="/rightweigh-logo.png" alt="Rightweigh"/><span>BRANCH ADMIN</span></a>
      <div className="rw-branch-select"><span>YOUR ACTIVE CLUB</span>{branches.length > 1 ? <><select aria-label="Active branch" value={branchId} onChange={e => setBranchId(e.target.value)}>{branches.map(branch => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select><ChevronDown size={15}/></> : <strong title={branchName}>{branchName}</strong>}</div>
      <label className="rw-admin-search"><Search size={15}/><input placeholder="Search this view" value={search} onChange={e => setSearch(e.target.value)}/><kbd>/</kbd></label>
      <nav className="rw-admin-nav" aria-label="Branch Admin sections">{visibleSections.map(section => <section key={section.title}><small>{section.title}</small>{section.items.map(([label, Icon]) => <button key={label} title={label} aria-label={label} className={screen === label ? 'active' : ''} onClick={() => { setScreen(label); setSearch(''); setSidebarOpen(false); setNotice(''); setError(''); }}><Icon size={17}/><span>{label}</span>{label === 'Dashboard' && <ArrowRight className="nav-hint" size={13}/>}</button>)}</section>)}</nav>
      <div className="rw-sidebar-bottom"><div className="rw-help-card"><span><ShieldCheck size={16}/></span><div><b>Branch-scoped access</b><small>Your role controls each action.</small></div></div><button className="rw-signout" onClick={signOut}><LogOut size={16}/> Sign out</button><div className="rw-admin-user"><span>{admin.name.split(' ').map(x => x[0]).join('').slice(0, 2)}</span><div><strong>{admin.name}</strong><small>{admin.subrole?.replaceAll('_', ' ') || 'Branch manager'}</small></div><button className="rw-user-settings" title="Settings" onClick={() => setPreferencesOpen(true)}><Settings size={15}/></button></div></div>
    </aside>
    <main className="rw-admin-main"><header className="rw-admin-topbar"><button className="rw-mobile-menu" aria-label="Open navigation" onClick={() => setSidebarOpen(true)}><Menu/></button><button className="rw-sidebar-toggle" aria-label={sidebarPinned ? 'Enable hover collapse' : 'Lock sidebar open'} title={sidebarPinned ? 'Auto-collapse on pointer leave · click to unlock' : 'Hover expands · click to lock open'} onClick={() => setSidebarPinned(value => !value)}>{sidebarPinned ? <PanelLeftClose size={18}/> : <PanelLeftOpen size={18}/>}</button><div className="rw-breadcrumb"><span>Rightweigh</span><i>/</i><strong>{screen}</strong></div><div className="rw-top-actions"><span className="rw-live"><i/> {branchName}</span><NotificationMenu items={announcementNotifications.map(item => ({ id: item.id, title: item.title, detail: item.published_at ? `Published ${dateText(item.published_at)} · ${item.audience || 'Branch update'}` : (item.audience || 'Branch update'), action: () => setScreen('Announcements') }))} onOpen={loadNotifications} onEmptyAction={() => setScreen("Announcements")} onManage={() => setPreferencesOpen(true)}/><button className="rw-theme-toggle" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} title="Toggle colour theme">{theme === 'dark' ? <Sun size={16}/> : <Moon size={16}/>}<span>{theme === 'dark' ? 'Light' : 'Dark'}</span></button><span className="rw-profile-chip">{admin.name.split(' ').map(x => x[0]).join('').slice(0, 2)}</span></div></header>
      <div className="rw-admin-content">{error && <div className="rw-admin-alert" role="alert"><AlertTriangle size={16}/>{error}<button onClick={() => setError('')} aria-label="Dismiss"><X size={15}/></button></div>}{notice && <div className="rw-admin-notice" role="status"><Check size={16}/>{notice}<button onClick={() => setNotice('')} aria-label="Dismiss"><X size={15}/></button></div>}
        {screen === 'Dashboard' ? <DashboardView data={dashboard} branchName={branchName} onNavigate={setScreen} permissions={activePermissions} /> : <section className="rw-admin-page"><div className="rw-page-heading"><div><span className="rw-eyebrow">{branchName.toUpperCase()} / OPERATIONS</span><h1>{pageTitle}</h1><p>{descriptions[screen] || 'Branch records, filtered to your authorized workspace.'}</p></div><div className="rw-page-tools">{screen === 'Inventory' && canCreate && <button className="rw-secondary" onClick={createConfig}><Plus size={16}/> Add product</button>}{screen === 'Trainer allocations' && canCreate && <button className="rw-secondary" onClick={() => { setForm({ name: '', email: '', phone: '', password: '', job_title: 'Fitness coach', specialization: '' }); setModal('trainer'); setError(''); }}><Plus size={16}/> Create trainer</button>}{creatable.has(screen) && canCreate && <button className="rw-primary" onClick={createConfig}><Plus size={16}/>{createLabel[screen] || 'Add record'}</button>}</div></div>
          {screen === 'Reports' ? <ReportsView branchId={branchId} canReadFinance={hasPermission('finance.read')} /> : <DataView screen={screen} rows={filteredRows} permissions={activePermissions} onStatus={updateStatus} onStock={recordStock} onAttendance={recordAttendance} onAssignMembership={row => { setForm({ member_id: row.id, membership_plan_id: '', starts_on: new Date().toISOString().slice(0, 10) }); setAssignmentOptions(current => ({ ...current, members: rows.length ? rows : [row] })); setModal('membership'); request('/api/v1/admin/plans', { branchId }).then(result => setAssignmentOptions(current => ({ ...current, plans: listPayload(result) }))).catch(e => setError(e.message)); }} onEdit={editRecord} onDelete={deleteRecord} onMaintenance={openMaintenance} onRefresh={() => loadRows(screen)} />}
        </section>}
      </div><footer className="rw-admin-footer"><span>RIGHTWEIGH · MOVE · LIFT · TRANSFORM</span><span>Local branch workspace · role scoped</span></footer>
    </main>
    {modal && <div className="rw-modal-shade" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setModal(''); }}><section className="rw-admin-modal" role="dialog" aria-modal="true" aria-labelledby="rw-modal-title"><button className="rw-modal-close" onClick={() => setModal('')} aria-label="Close"><X size={18}/></button><span className="rw-eyebrow">{branchName.toUpperCase()} / {modal === 'edit-plan' ? 'EDIT RECORD' : 'NEW RECORD'}</span><h2 id="rw-modal-title">{modalTitles[modal] || 'Edit membership plan'}</h2><form onSubmit={modal === 'maintenance' ? submitMaintenance : modal === 'edit-plan' ? saveEdit : submitForm}>{renderFields(modal === 'edit-plan' ? 'plan' : modal, form, setForm, assignmentOptions)}<div className="rw-modal-actions"><button type="button" className="rw-secondary" onClick={() => setModal('')}>Cancel</button><button className="rw-primary" disabled={busy}>{busy ? 'Saving…' : 'Save record'} <ArrowRight size={16}/></button></div></form></section></div>}
    {preferencesOpen && <div className="rw-modal-shade" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setPreferencesOpen(false); }}><section className="rw-admin-modal rw-preferences-modal" role="dialog" aria-modal="true" aria-labelledby="rw-preferences-title"><button className="rw-modal-close" onClick={() => setPreferencesOpen(false)} aria-label="Close"><X size={18}/></button><span className="rw-eyebrow">BRANCH ADMIN / PREFERENCES</span><h2 id="rw-preferences-title">Workspace settings</h2><p>Control the appearance and notification links for this branch workspace.</p><label className="rw-preference-row"><span><b>Light appearance</b><small>Use the brighter workspace theme.</small></span><input type="checkbox" checked={theme === 'light'} onChange={e => setTheme(e.target.checked ? 'light' : 'dark')}/></label><label className="rw-preference-row"><span><b>Branch announcements</b><small>Show published updates in the notification area.</small></span><input type="checkbox" defaultChecked={localStorage.getItem('rightweigh-admin-notifications') !== 'off'} onChange={e => localStorage.setItem('rightweigh-admin-notifications', e.target.checked ? 'on' : 'off')}/></label><div className="rw-settings-note">Signed in as {admin.email || admin.name}. For account access changes, contact your organization administrator.</div></section></div>}
  </div>;
}

const descriptions = { 'Activity & tasks': 'Small follow-ups that keep branch operations moving.', Leads: 'A branch-scoped pipeline with duplicate checks and a visible activity trail.', 'Trial bookings': 'Schedule and track first visits linked to your lead pipeline.', Members: 'Find member accounts and review basic membership records.', 'Membership plans': 'Maintain branch plans while preserving purchased terms.', Attendance: 'Review check-ins and record audited manual entry when authorized.', 'Trainer allocations': 'Assign an active branch coach to a member. The assignment immediately appears in the shared Trainer Portal.', Inventory: 'Products and stock-on-hand from an append-only movement ledger.', Expenses: 'Submit branch spending for review; approval and payment remain separate.', Equipment: 'Track branch assets and raise service tickets.', Announcements: 'Publish branch updates to the selected audience.', 'Support tickets': 'Review branch-scoped requests and route them through the shared portal workflow.', 'Audit history': 'Read-only history of branch actions.', Reports: 'Attendance aggregates and expense totals calculated from stored records.' };
const creatable = new Set(['Leads', 'Trial bookings', 'Members', 'Membership plans', 'Activity & tasks', 'Trainer allocations', 'Expenses', 'Equipment', 'Announcements', 'Support tickets']);
const createLabel = { Leads: 'Add lead', 'Trial bookings': 'Book a trial', Members: 'Assign membership', 'Membership plans': 'Create plan', 'Activity & tasks': 'Add task', 'Trainer allocations': 'Assign trainer', Expenses: 'Submit expense', Equipment: 'Register asset', Announcements: 'New announcement', 'Support tickets': 'Open ticket' };
const modalTitles = { trainer: 'Create trainer', lead: 'Add a lead', trial: 'Book a club visit', membership: 'Assign membership', plan: 'Create a membership plan', task: 'Add a follow-up', assignment: 'Assign a trainer', product: 'Add a product', expense: 'Submit an expense', equipment: 'Register equipment', maintenance: 'Open a maintenance ticket', announcement: 'Publish an announcement', support: 'Open a support ticket' };
const fields = {
  lead: [['name', 'Full name', 'text', true], ['email', 'Email', 'email'], ['phone', 'Phone', 'tel'], ['source', 'Source', 'select', true, ['walk_in:Walk-in', 'website:Website', 'referral:Referral', 'phone:Phone', 'social:Social', 'other:Other']], ['follow_up_at', 'Follow-up date', 'datetime-local'], ['notes', 'Notes', 'textarea']],
  trial: [['guest_name', 'Guest name', 'text', true], ['guest_email', 'Email', 'email'], ['guest_phone', 'Phone', 'tel'], ['starts_at', 'Visit date & time', 'datetime-local', true], ['notes', 'Visit notes', 'textarea']],
  plan: [['name', 'Plan name', 'text', true], ['description', 'Description', 'textarea'], ['validity_days', 'Validity (days)', 'number', true], ['visit_limit', 'Visit limit (blank for unlimited)', 'number'], ['personal_training_credits', 'PT credits', 'number'], ['price_paise', 'Price (₹)', 'number', true], ['is_available', 'Available to members', 'checkbox']],
  task: [['title', 'Task', 'text', true], ['description', 'Details', 'textarea'], ['priority', 'Priority', 'select', true, ['low:Low', 'normal:Normal', 'high:High']], ['due_on', 'Due date', 'date']],
  product: [['sku', 'SKU', 'text', true], ['name', 'Product name', 'text', true], ['category', 'Category', 'text'], ['unit_price', 'Unit price (₹)', 'number', true], ['reorder_level', 'Low stock threshold', 'number', true]],
  expense: [['category', 'Category', 'text', true], ['description', 'Description', 'text', true], ['amount', 'Amount (₹)', 'number', true], ['spent_on', 'Date spent', 'date', true], ['reference', 'Receipt or reference', 'text']],
  equipment: [['asset_tag', 'Asset tag', 'text', true], ['name', 'Equipment name', 'text', true], ['location', 'Location', 'text'], ['purchased_on', 'Purchase date', 'date'], ['warranty_until', 'Warranty until', 'date']],
  announcement: [['title', 'Announcement title', 'text', true], ['body', 'Message', 'textarea', true], ['audience', 'Audience', 'select', true, ['members:Members', 'trainers:Trainers', 'staff:Staff', 'all:Everyone in branch']]],
  support: [['subject', 'Subject', 'text', true], ['description', 'Details', 'textarea'], ['priority', 'Priority', 'select', true, ['low:Low', 'normal:Normal', 'high:High']]],
  maintenance: [['title', 'Issue summary', 'text', true], ['description', 'Details', 'textarea'], ['priority', 'Priority', 'select', true, ['low:Low', 'normal:Normal', 'high:High']], ['scheduled_for', 'Scheduled date', 'date']],
};
function renderFields(type, form, setForm, options = { trainers: [], members: [], plans: [] }) { if (type === 'trainer') return <div className="rw-form-grid"><label>Full name<input required value={form.name || ''} onChange={e => setForm({ ...form, name: e.target.value })}/></label><label>Email<input type="email" required value={form.email || ''} onChange={e => setForm({ ...form, email: e.target.value })}/></label><label>Phone<input value={form.phone || ''} onChange={e => setForm({ ...form, phone: e.target.value })}/></label><label>Job title<input required value={form.job_title || ''} onChange={e => setForm({ ...form, job_title: e.target.value })}/></label><label>Specialization<input value={form.specialization || ''} onChange={e => setForm({ ...form, specialization: e.target.value })}/></label><label>Initial password<input type="password" minLength="12" required value={form.password || ''} onChange={e => setForm({ ...form, password: e.target.value })}/></label></div>; if (type === 'membership') return <div className="rw-form-grid"><label>Member<select required value={form.member_id} onChange={e => setForm({ ...form, member_id: e.target.value })}><option value="">Choose a branch member</option>{options.members.map(member => <option key={member.id} value={member.id}>{member.name} · {member.member_code}</option>)}</select></label><label>Membership plan<select required value={form.membership_plan_id} onChange={e => setForm({ ...form, membership_plan_id: e.target.value })}><option value="">Choose a plan</option>{options.plans.filter(plan => plan.is_available !== false).map(plan => <option key={plan.id} value={plan.id}>{plan.name} · {money(plan.price_paise, true)}</option>)}</select></label><label>Starts on<input type="date" required value={form.starts_on || ''} onChange={e => setForm({ ...form, starts_on: e.target.value })}/></label></div>; if (type === 'assignment') return <div className="rw-form-grid"><label>Trainer<select required value={form.trainer_id} onChange={e => setForm({ ...form, trainer_id: e.target.value })}><option value="">Choose a branch trainer</option>{options.trainers.map(trainer => <option key={trainer.id} value={trainer.id}>{trainer.name}{trainer.job_title ? ` · ${trainer.job_title}` : ''}</option>)}</select></label><label>Member<select required value={form.member_id} onChange={e => setForm({ ...form, member_id: e.target.value })}><option value="">Choose a branch member</option>{options.members.map(member => <option key={member.id} value={member.id}>{member.name} · {member.member_code}</option>)}</select></label></div>; return <div className="rw-form-grid">{(fields[type] || []).map(([name, label, kind, required, choices]) => <label key={name} className={kind === 'textarea' ? 'wide' : ''}>{label}{kind === 'textarea' ? <textarea required={required} rows="3" value={form[name] || ''} onChange={e => setForm({ ...form, [name]: e.target.value })}/> : kind === 'select' ? <select required={required} value={form[name] ?? ''} onChange={e => setForm({ ...form, [name]: e.target.value })}>{choices.map(choice => { const [value, text] = choice.split(':'); return <option key={value} value={value}>{text}</option>; })}</select> : kind === 'checkbox' ? <input type="checkbox" checked={Boolean(form[name])} onChange={e => setForm({ ...form, [name]: e.target.checked })}/> : <input type={kind} min={kind === 'number' ? 0 : undefined} step={name === 'price_paise' || name === 'unit_price' || name === 'amount' ? '0.01' : undefined} required={required} value={form[name] ?? ''} onChange={e => setForm({ ...form, [name]: e.target.value })}/>}</label>)}</div>; }

function DashboardView({ data, branchName, onNavigate, permissions = [] }) {
  const stats = data?.stats || {};
  const cards = [['Active members', stats.active_members, Users, 'Current paid access'], ['New leads', stats.new_leads, ArrowUpRight, 'Needs a next step'], ['Trials today', stats.trials_today, CalendarDays, 'Scheduled first visits'], ['Visits today', stats.visits_today, Activity, 'Recorded check-ins'], ['Open tasks', stats.open_tasks, ClipboardList, 'Branch follow-ups'], ['Low stock', stats.low_stock, Package, 'At or below reorder level']].filter(([, value]) => value !== null);
  const shortcuts = [['Add a lead', 'Leads', Users], ['Book a trial', 'Trial bookings', CalendarDays], ['Check attendance', 'Attendance', Activity], ['Review expenses', 'Expenses', Wallet]].filter(([, target]) => permissions.includes(writePermissionForScreen[target]));
  return <div className="rw-dashboard"><div className="rw-page-heading rw-dashboard-heading"><div><span className="rw-eyebrow">{branchName.toUpperCase()} / DAILY OPERATIONS</span><h1>Branch at a glance.</h1><p>Live branch records and the next actions for your team.</p></div><span className="rw-date-chip"><CalendarDays size={15}/>{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</span></div><div className="rw-kpi-grid">{cards.map(([label, value, Icon, hint]) => <article className="rw-kpi" key={label}><div><span>{label}</span><Icon size={18}/></div><strong>{value ?? '—'}</strong><small>{hint}</small></article>)}</div><div className="rw-dashboard-grid">{permissions.includes('leads.read') && <section className="rw-panel rw-leads-widget"><div className="rw-panel-heading"><div><span className="rw-eyebrow">CRM / FOLLOW THROUGH</span><h2>Recent leads</h2></div><button className="rw-link-button" onClick={() => onNavigate('Leads')}>Open pipeline <ArrowRight size={15}/></button></div>{data?.recent_leads?.length ? data.recent_leads.map(item => <div className="rw-record-line" key={item.id}><span className="rw-record-avatar">{item.name?.slice(0, 1)}</span><div><strong>{item.name}</strong><small>{item.source} · Added {dateText(item.created_at)}</small></div><span className={`rw-status status-${item.stage}`}>{item.stage.replace('_', ' ')}</span></div>) : <Empty title="No open leads" text="New enquiries will appear here once recorded."/>}</section>}{permissions.includes('trials.read') && <section className="rw-panel rw-trials-widget"><div className="rw-panel-heading"><div><span className="rw-eyebrow">UP NEXT</span><h2>Upcoming visits</h2></div><button className="rw-link-button" onClick={() => onNavigate('Trial bookings')}>View bookings <ArrowRight size={15}/></button></div>{data?.upcoming_trials?.length ? data.upcoming_trials.map(item => <div className="rw-trial-line" key={item.id}><span className="rw-trial-icon"><CalendarDays size={17}/></span><div><strong>{item.guest_name}</strong><small>{dateText(item.starts_at)}</small></div></div>) : <Empty title="No upcoming trials" text="Book a first visit from the CRM workspace."/>}</section>}<section className="rw-panel rw-shortcuts"><div className="rw-panel-heading"><div><span className="rw-eyebrow">BRANCH TOOLS</span><h2>Make the next move.</h2></div><Gauge size={19}/></div><div className="rw-shortcut-grid">{shortcuts.map(([label, target, Icon]) => <button key={label} onClick={() => onNavigate(target)}><Icon size={17}/><span>{label}</span><ArrowRight size={14}/></button>)}</div></section>{permissions.includes('inventory.read') && <section className="rw-panel rw-stock-widget"><div className="rw-panel-heading"><div><span className="rw-eyebrow">STOCK WATCH</span><h2>Items to keep an eye on</h2></div><button className="rw-link-button" onClick={() => onNavigate('Inventory')}>Inventory <ArrowRight size={15}/></button></div>{data?.low_stock_items?.length ? data.low_stock_items.map(item => <div className="rw-stock-line" key={item.id}><div><strong>{item.name}</strong><small>{item.sku} · reorder at {item.reorder_level}</small></div><span>{item.quantity_on_hand} left</span></div>) : <Empty title="Stock looks steady" text="No products are below their configured reorder level."/>}</section>}</div></div>;
}

function DataView({ screen, rows, permissions = [], onStatus, onStock, onAttendance, onAssignMembership, onEdit, onDelete, onMaintenance, onRefresh }) {
  const defs = columns[screen] || [];
  return <div className="rw-table-card"><div className="rw-table-toolbar"><div><span className="rw-count">{rows.length}</span><span> records in this view</span></div><button className="rw-icon-button" onClick={onRefresh} title="Refresh records"><Activity size={16}/></button></div>{rows.length === 0 ? <Empty title={emptyTitle[screen] || `No ${screen.toLowerCase()} yet`} text={emptyCopy[screen] || 'Records will appear here when they are added to this branch.'}/> : <div className="rw-table-scroll"><table><thead><tr>{defs.map(([, title]) => <th key={title}>{title}</th>)}<th>Action</th></tr></thead><tbody>{rows.map(row => <tr key={row.id}>{defs.map(([key]) => <td key={key}>{renderCell(key, row[key])}</td>)}<td><RowAction screen={screen} row={row} permissions={permissions} onStatus={onStatus} onStock={onStock} onAttendance={onAttendance} onAssignMembership={onAssignMembership} onEdit={onEdit} onDelete={onDelete} onMaintenance={onMaintenance}/></td></tr>)}</tbody></table></div>}</div>;
}
function renderCell(key, value) { if (value === null || value === undefined || value === '') return '—'; if (key === 'price_paise') return money(value, true); if (key === 'unit_price' || key === 'amount') return money(value); if (key.includes('at') || key === 'due_on' || key.includes('until')) return dateText(value); if (key === 'is_available') return value ? 'Yes' : 'No'; return String(value).replaceAll('_', ' '); }
function RowAction({ screen, row, permissions, onStatus, onStock, onAttendance, onAssignMembership, onEdit, onDelete, onMaintenance }) {
  const requiredPermission = writePermissionForScreen[screen];
  if (!permissions.includes(requiredPermission)) return <span className="rw-muted">—</span>;
  if (screen === 'Leads' && !['converted', 'lost'].includes(row.stage)) return <select className="rw-row-select" aria-label={`Change ${row.name} lead stage`} value={row.stage} onChange={e => onStatus(row, e.target.value)}>{['new', 'contacted', 'trial_booked', 'qualified', 'converted', 'lost'].map(item => <option key={item}>{item}</option>)}</select>;
  if (screen === 'Trial bookings' && row.status === 'booked') return <select className="rw-row-select" aria-label={`Update ${row.guest_name} trial`} value={row.status} onChange={e => onStatus(row, e.target.value)}>{['booked', 'attended', 'no_show', 'cancelled'].map(item => <option key={item}>{item}</option>)}</select>;
  if (screen === 'Activity & tasks' && row.status === 'open') return <button className="rw-action-button" onClick={() => onStatus(row, 'completed')}><Check size={14}/> Complete</button>;
  if (screen === 'Trainer allocations' && row.status === 'active') return <button className="rw-action-button" onClick={() => onStatus(row, 'revoked')}><X size={14}/> Revoke access</button>;
  if (screen === 'Membership plans') return <span className="rw-row-actions"><button className="rw-action-button" onClick={() => onEdit(row)}>Edit</button><button className="rw-action-button danger" onClick={() => onDelete(row)}>Delete</button></span>;
  if (screen === 'Inventory') return <button className="rw-action-button" onClick={() => onStock(row)}><Plus size={14}/> Receive stock</button>;
  if (screen === 'Members') return <button className="rw-action-button" onClick={() => onAssignMembership(row)}><CreditCard size={14}/> Assign membership</button>;
  if (screen === 'Equipment') return <button className="rw-action-button" onClick={() => onMaintenance(row)}><Wrench size={14}/> Service ticket</button>;
  return <span className="rw-muted">—</span>;
}
const emptyTitle = { Leads: 'No leads match this view', 'Trial bookings': 'No trial visits yet', Members: 'No members found', 'Membership plans': 'No plans are set up', Attendance: 'No check-ins today', Inventory: 'No products are registered', Expenses: 'No expenses have been submitted', Equipment: 'No equipment is registered', Announcements: 'No announcements yet', 'Support tickets': 'No open support tickets', 'Activity & tasks': 'No open follow-ups', 'Audit history': 'No activity recorded yet' };
const emptyCopy = { Leads: 'Create a lead to start a branch-scoped follow-up history.', 'Trial bookings': 'Book a first visit from the CRM to see it here.', Members: 'Try another search or check the selected branch.', Attendance: 'Attendance appears here when a member checks in or an authorized admin records an override.', 'Membership plans': 'Add a plan when your branch pricing and terms are approved.', Inventory: 'Add products and record stock receipts to establish on-hand quantity.', Expenses: 'Submitted expenses appear here for review.', Equipment: 'Register the equipment assets located at this club.', 'Support tickets': 'Requests are scoped to this branch.', 'Audit history': 'Every authorized admin action will be listed here.' };
function Empty({ title, text }) { return <div className="rw-empty"><span><FileText size={18}/></span><strong>{title}</strong><small>{text}</small></div>; }

function ReportsView({ branchId, canReadFinance }) {
  const [attendance, setAttendance] = useState([]); const [finance, setFinance] = useState(null); const [error, setError] = useState('');
  useEffect(() => { Promise.all([request('/api/v1/admin/reports/attendance', { branchId }), canReadFinance ? request('/api/v1/admin/reports/finance', { branchId }) : Promise.resolve(null)]).then(([a, f]) => { setAttendance(a); setFinance(f); }).catch(e => setError(e.message)); }, [branchId, canReadFinance]);
  const max = Math.max(1, ...attendance.map(row => Number(row.visits)));
  return <div className="rw-reports-grid">{error && <div className="rw-admin-alert">{error}</div>}<section className="rw-panel"><span className="rw-eyebrow">LAST 30 DAYS / ATTENDANCE</span><h2>Member visits by day</h2><div className="rw-bars">{attendance.map(item => <div key={item.date} title={`${item.date}: ${item.visits} visits`}><span style={{ height: `${Math.max(4, Number(item.visits) / max * 100)}%` }}/><small>{String(item.date).slice(5)}</small></div>)}</div>{!attendance.length && <Empty title="No attendance in this period" text="Attendance reports will populate from recorded check-ins."/>}</section>{canReadFinance && <section className="rw-panel"><span className="rw-eyebrow">FINANCE / APPROVED EXPENSES</span><h2>Branch expense summary</h2><div className="rw-finance-stat"><span>Approved in period</span><strong>{money(finance?.expenses)}</strong></div><div className="rw-finance-stat"><span>Submitted for review</span><strong>{money(finance?.expense_submissions)}</strong></div><p className="rw-report-note">{finance?.note || 'Totals use branch records and do not include unverified revenue.'}</p></section>}</div>;
}
