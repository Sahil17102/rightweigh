import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity, AlertTriangle, ArrowDownRight, ArrowRight, ArrowUpRight, Building2, Check, ChevronDown,
  CircleHelp, ClipboardList, CreditCard, Database, FileClock, Gauge, LayoutDashboard, LogOut,
  Menu, Moon, PanelLeftClose, PanelLeftOpen, Plus, Search, Settings2, ShieldCheck, Sun, Users, Wallet, X, Mail, Phone, CalendarDays, Clock3, Dumbbell, Droplets, BadgeCheck,
} from 'lucide-react';
import './super-admin.css';
import NotificationMenu from '../shared/NotificationMenu';

const navGroups = [
  { title: 'OVERVIEW', items: [['Executive dashboard', LayoutDashboard], ['Branch comparison', Activity]] },
  { title: 'ORGANIZATION', items: [['Branches', Building2], ['Branch admins', ShieldCheck], ['All users', Users], ['Organization profile', Settings2]] },
  { title: 'GOVERNANCE', items: [['Audit history', FileClock], ['System health', Gauge], ['Announcements', Mail], ['Approvals', ClipboardList], ['Account & security', Settings2]] },
];

const API_BASE = (import.meta.env.VITE_API_BASE_URL || 'https://rightweigh-core-api.onrender.com').replace(/\/$/, '');
const TOKEN_KEY = 'rightweigh-super-admin-token';
async function request(path, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const token = localStorage.getItem(TOKEN_KEY);
  const headers = { Accept: 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...options.headers };
  const response = await fetch(`${API_BASE}${path}`, { ...options, method, headers });
  if (!response.ok) { const data = await response.json().catch(() => ({})); throw new Error(data.message || Object.values(data.errors || {}).flat()[0] || `Request failed (${response.status})`); }
  if (response.status === 204) return null;
  try { return await response.json(); } catch { throw new Error('The member service returned an invalid response. Check the API deployment.'); }
}

const initialScreen = () => window.location.pathname.split('/')[2] || 'dashboard';
const routeFor = screen => window.location.hostname === 'rightweigh-1superadmin.onrender.com' ? '/' : `/super-admin/${({ 'Executive dashboard': 'dashboard', 'Branch comparison': 'branch-comparison', Branches: 'branches', 'Branch admins': 'admins', 'All users': 'users', 'Organization profile': 'organization', 'Audit history': 'audit', 'System health': 'health', Announcements: 'announcements', Approvals: 'approvals', 'Account & security': 'account-security' }[screen] || 'dashboard')}`;
const screenFor = path => ({ dashboard: 'Executive dashboard', 'branch-comparison': 'Branch comparison', branches: 'Branches', admins: 'Branch admins', users: 'All users', organization: 'Organization profile', audit: 'Audit history', health: 'System health', announcements: 'Announcements', approvals: 'Approvals', 'account-security': 'Account & security' }[path] || 'Executive dashboard');
const fmt = value => new Intl.NumberFormat('en-IN').format(Number(value || 0));
const money = value => value == null ? 'Not connected' : new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Number(value) / 100);
const date = value => value ? new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—';

const emptyBranch = { name: '', code: '', timezone: 'Asia/Kolkata', address: '', contact_phone: '', contact_email: '', capacity: '', opens_on: '' };
const emptyAdmin = { name: '', email: '', phone: '', password: '', branch_id: '', subrole: 'branch_manager' };
const emptyTrainer = { name: '', email: '', phone: '', password: '', branch_id: '', job_title: 'Fitness coach', specialization: '' };
const initials = person => String(person?.name || person?.email || 'Admin').trim().split(/\s+/).map(part => part[0]).join('').slice(0, 2).toUpperCase() || 'AD';

export default function SuperAdminPortal() {
  const [admin, setAdmin] = useState(null);
  const [screen, setScreen] = useState(screenFor(initialScreen()));
  const [theme, setTheme] = useState(() => localStorage.getItem('rightweigh-super-admin-theme-v2') || 'light');
  const [sidebarPinned, setSidebarPinned] = useState(() => localStorage.getItem('rightweigh-super-admin-sidebar') !== 'auto');
  const [sidebarHovered, setSidebarHovered] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [identity, setIdentity] = useState({ login: '', password: '' });
  const [credentialsForm, setCredentialsForm] = useState({ email: '', current_password: '', new_password: '', new_password_confirmation: '' });
  const [data, setData] = useState(null);
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState('');
  const [form, setForm] = useState(emptyBranch);
  const [selectedBranch, setSelectedBranch] = useState(null);
  const [memberDetail, setMemberDetail] = useState(null);
  const [memberDetailLoading, setMemberDetailLoading] = useState(false);
  const [memberDetailError, setMemberDetailError] = useState('');
  const [memberAttendancePage, setMemberAttendancePage] = useState(1);
  const [page, setPage] = useState(1);
  const [branchOptions, setBranchOptions] = useState([]);
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [branchFilter, setBranchFilter] = useState('');
  const [notificationPrefs, setNotificationPrefs] = useState(() => localStorage.getItem('rightweigh-super-admin-notifications') !== 'off');
  const [announcementForm, setAnnouncementForm] = useState({ branch_id: '', title: '', body: '', audience: 'all', expires_at: '' });

  useEffect(() => {
    document.documentElement.dataset.superAdminTheme = theme;
    localStorage.setItem('rightweigh-super-admin-theme-v2', theme);
  }, [theme]);
  useEffect(() => { localStorage.setItem('rightweigh-super-admin-sidebar', sidebarPinned ? 'pinned' : 'auto'); }, [sidebarPinned]);

  const loadIdentity = useCallback(async () => {
    if (!localStorage.getItem(TOKEN_KEY)) { setAdmin(null); setLoading(false); return; }
    try { const result = await request('/api/v1/super-admin/me'); const safeAdmin = { ...(result.admin || {}), name: result.admin?.name || result.admin?.email || 'Organization administrator', email: result.admin?.email || '' }; setAdmin(safeAdmin); setCredentialsForm(current => ({ ...current, email: safeAdmin.email })); }
    catch (e) { setAdmin(null); setError(e.message); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { loadIdentity(); }, [loadIdentity]);
  useEffect(() => {
    if (!admin) return;
    request('/api/v1/super-admin/branches?per_page=100').then(result => setBranchOptions(result.data || [])).catch(() => setBranchOptions([]));
  }, [admin]);
  useEffect(() => {
    const handlePop = () => setScreen(screenFor(window.location.pathname.split('/')[2]));
    window.addEventListener('popstate', handlePop);
    return () => window.removeEventListener('popstate', handlePop);
  }, []);
  const navigate = name => { setScreen(name); setSearch(''); setPage(1); setRoleFilter(''); setStatusFilter(''); setBranchFilter(''); window.history.pushState({}, '', routeFor(name)); window.scrollTo({ top: 0, behavior: 'smooth' }); };

  const loadData = useCallback(async () => {
    if (!admin) return;
    setError('');
    try {
      const endpoints = {
        'Executive dashboard': '/dashboard',
        'Branch comparison': '/branches?per_page=100',
        Branches: `/branches?per_page=100&q=${encodeURIComponent(search)}`,
        'Branch admins': `/admins?per_page=100&q=${encodeURIComponent(search)}${branchFilter ? `&branch_id=${branchFilter}` : ''}`,
        'All users': `/users?per_page=50&q=${encodeURIComponent(search)}&page=${page}${roleFilter ? `&role=${roleFilter}` : ''}${branchFilter ? `&branch_id=${branchFilter}` : ''}${statusFilter ? `&status=${statusFilter}` : ''}`,
        'Organization profile': '/organization',
        'Audit history': `/audit-logs?per_page=50&q=${encodeURIComponent(search)}&page=${page}`,
        'System health': '/system-health',
        Announcements: '/announcements',
      };
      setData(endpoints[screen] ? await request(`/api/v1/super-admin${endpoints[screen]}`) : null);
    } catch (exception) { setError(exception.message); }
  }, [admin, screen, search, page, roleFilter, statusFilter, branchFilter]);
  useEffect(() => { loadData(); }, [loadData]);

  const signIn = async event => {
    event.preventDefault(); setBusy(true); setError('');
    try {
      const response = await request('/api/v1/super-admin/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ login: identity.login, password: identity.password }) });
      localStorage.setItem(TOKEN_KEY, response.token); setAdmin(response.admin); setIdentity({ login: identity.login, password: '' }); setNotice('Signed in securely.');
    } catch (exception) { setError(exception.message); }
    finally { setBusy(false); }
  };
  const signOut = async () => { try { await request('/api/v1/super-admin/auth/logout', { method: 'POST' }); } finally { localStorage.removeItem(TOKEN_KEY); setAdmin(null); setData(null); } };
  const publishAnnouncement = async event => { event.preventDefault(); setBusy(true); setError(''); try { await request('/api/v1/super-admin/announcements', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...announcementForm, branch_id: Number(announcementForm.branch_id), expires_at: announcementForm.expires_at || null }) }); setAnnouncementForm({ branch_id: '', title: '', body: '', audience: 'all', expires_at: '' }); setNotice('Announcement published to the selected Branch Admin workspace.'); await loadData(); } catch (exception) { setError(exception.message); } finally { setBusy(false); } };

  const saveBranch = async event => {
    event.preventDefault(); setBusy(true); setError('');
    const payload = { ...form, capacity: form.capacity === '' ? null : Number(form.capacity), opens_on: form.opens_on || null };
    try {
      if (selectedBranch) await request(`/api/v1/super-admin/branches/${selectedBranch.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      else await request('/api/v1/super-admin/branches', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      setModal(''); setSelectedBranch(null); setNotice(selectedBranch ? 'Branch settings saved.' : 'Branch created. Existing records remain preserved.'); await loadData();
    } catch (exception) { setError(exception.message); }
    finally { setBusy(false); }
  };

  const changeBranchStatus = async branch => {
    const action = branch.is_active ? 'deactivate' : 'activate';
    const reason = window.prompt(`Why do you want to ${action} ${branch.name}?`);
    if (!reason || reason.trim().length < 8) { if (reason !== null) setError('Please enter a reason of at least 8 characters.'); return; }
    const impact = `This keeps historical records. Current counts: ${fmt(branch.members_count)} member accounts, ${fmt(branch.admins_count)} admin assignments, ${fmt(branch.trainers_count)} trainers. Continue?`;
    if (!window.confirm(impact)) return;
    setBusy(true); setError('');
    try {
      const result = await request(`/api/v1/super-admin/branches/${branch.id}/status`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ is_active: !branch.is_active, reason: reason.trim(), confirm_impact: true }) });
      const i = result.impact;
      setNotice(`${branch.name} ${result.branch.is_active ? 'activated' : 'deactivated'}. ${fmt(i.active_memberships)} active memberships and ${fmt(i.open_support_tickets)} open support tickets were recorded in the impact audit.`); await loadData();
    } catch (exception) { setError(exception.message); }
    finally { setBusy(false); }
  };

  const createAdmin = async event => {
    event.preventDefault(); setBusy(true); setError('');
    try {
      await request('/api/v1/super-admin/admins', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...form, branch_id: Number(form.branch_id) }) });
      setModal(''); setForm(emptyAdmin); setNotice('Branch Admin and branch-scoped permissions created. Share initial access through your approved secure channel.'); await loadData();
    } catch (exception) { setError(exception.message); }
    finally { setBusy(false); }
  };
  const createTrainer = async event => {
    event.preventDefault(); setBusy(true); setError('');
    try {
      await request('/api/v1/super-admin/trainers', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...form, branch_id: Number(form.branch_id) }) });
      setModal(''); setForm(emptyTrainer); setNotice('Trainer account and branch profile created. Share the initial login securely.'); await loadData();
    } catch (exception) { setError(exception.message); }
    finally { setBusy(false); }
  };
  const updateUserStatus = async user => {
    const next = !user.is_active;
    const reason = window.prompt(`Reason to ${next ? 'activate' : 'suspend'} ${user.name}?`);
    if (!reason || reason.trim().length < 8) { if (reason !== null) setError('Please enter a reason of at least 8 characters.'); return; }
    try { await request(`/api/v1/super-admin/users/${user.id}/status`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ is_active: next, reason: reason.trim() }) }); setNotice(`${user.name} is now ${next ? 'active' : 'suspended'}.`); await loadData(); }
    catch (exception) { setError(exception.message); }
  };
  const openMemberDetail = async user => {
    setMemberDetail({ member: user }); setMemberAttendancePage(1); setMemberDetailLoading(true); setMemberDetailError('');
    try { setMemberDetail(await request(`/api/v1/super-admin/users/${user.id}/details?attendance_page=1`)); }
    catch (exception) { setMemberDetailError(exception.message); }
    finally { setMemberDetailLoading(false); }
  };
  const changeMemberAttendancePage = async nextPage => {
    if (!memberDetail?.member?.id || nextPage < 1) return;
    setMemberAttendancePage(nextPage); setMemberDetailLoading(true); setMemberDetailError('');
    try { setMemberDetail(await request(`/api/v1/super-admin/users/${memberDetail.member.id}/details?attendance_page=${nextPage}`)); }
    catch (exception) { setMemberDetailError(exception.message); }
    finally { setMemberDetailLoading(false); }
  };
  const saveOrganization = async event => {
    event.preventDefault(); setBusy(true); setError('');
    const payload = Object.fromEntries(new FormData(event.currentTarget).entries());
    try { setData(await request('/api/v1/super-admin/organization', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })); setNotice('Organization profile updated and audit logged.'); }
    catch (exception) { setError(exception.message); }
    finally { setBusy(false); }
  };
  const saveCredentials = async event => {
    event.preventDefault(); setBusy(true); setError('');
    const payload = { current_password: credentialsForm.current_password };
    if (credentialsForm.email.trim() && credentialsForm.email.trim().toLowerCase() !== admin.email.toLowerCase()) payload.email = credentialsForm.email.trim();
    if (credentialsForm.new_password) { payload.new_password = credentialsForm.new_password; payload.new_password_confirmation = credentialsForm.new_password_confirmation; }
    try { const result = await request('/api/v1/super-admin/me/credentials', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }); setAdmin(result.admin); setCredentialsForm({ email: result.admin.email, current_password: '', new_password: '', new_password_confirmation: '' }); setNotice('Login credentials updated. The change was recorded in the audit history.'); }
    catch (exception) { setError(exception.message); }
    finally { setBusy(false); }
  };
  const startAdminCreate = async () => {
    setError(''); setModal('admin'); setForm(emptyAdmin);
    try { const result = await request('/api/v1/super-admin/branches?per_page=100'); const available = result.data || []; setBranchOptions(available); setForm({ ...emptyAdmin, branch_id: available.find(branch => branch.is_active)?.id || '' }); }
    catch (exception) { setError(exception.message); setModal(''); }
  };
  const startTrainerCreate = async () => {
    setError(''); setModal('trainer'); setForm(emptyTrainer);
    try { const result = await request('/api/v1/super-admin/branches?per_page=100'); const available = result.data || []; setBranchOptions(available); setForm({ ...emptyTrainer, branch_id: available.find(branch => branch.is_active)?.id || '' }); }
    catch (exception) { setError(exception.message); setModal(''); }
  };

  const branches = useMemo(() => data?.data || data?.branches || [], [data]);
  const rows = useMemo(() => data?.data || [], [data]);
  const startBranchEdit = branch => { setSelectedBranch(branch); setForm(Object.fromEntries(Object.entries({ ...emptyBranch, ...branch }).map(([key, value]) => [key, value ?? '']))); setModal('branch'); setError(''); };
  const startBranchCreate = () => { setSelectedBranch(null); setForm(emptyBranch); setModal('branch'); setError(''); };
  const saStats = screen === 'Executive dashboard' ? data?.stats : null;
  const saNotifications = notificationPrefs && saStats ? [
    saStats.open_support_tickets > 0 && { id: 'support', title: 'Support needs follow-up', detail: `${fmt(saStats.open_support_tickets)} open organization-wide`, action: () => navigate('Executive dashboard') },
    saStats.low_stock_items > 0 && { id: 'stock', title: 'Inventory below reorder level', detail: `${fmt(saStats.low_stock_items)} active items`, action: () => navigate('Branches') },
    saStats.upcoming_renewals > 0 && { id: 'renewals', title: 'Memberships nearing renewal', detail: `${fmt(saStats.upcoming_renewals)} in the next 30 days`, action: () => navigate('Executive dashboard') },
  ].filter(Boolean) : [];

  if (loading) return <div className="rw-sa-loading"><span className="rw-sa-pulse"/>Securing your workspace…</div>;
  if (!admin) return <main className="rw-sa-login" data-theme={theme}>
    <div className="rw-sa-login-orbit orbit-a"/><div className="rw-sa-login-orbit orbit-b"/>
    <div className="rw-sa-login-brand"><a href="/"><img src="/rightweigh-logo.png" alt="Rightweigh"/></a><span>ORGANIZATION CONTROL</span></div>
    <section className="rw-sa-login-copy"><span className="rw-sa-kicker">RIGHTWEIGH · PRIVATE ADMINISTRATION</span><h1>One view.<br/><em>Every club.</em></h1><p>Organization-wide operations, access and oversight in one secure workspace.</p><div className="rw-sa-login-trust"><ShieldCheck size={18}/> Protected organization access</div></section>
    <section className="rw-sa-login-card"><div className="rw-sa-card-mark"><Activity size={21}/></div><span className="rw-sa-kicker">SUPER ADMIN ACCESS</span><h2>Welcome back.</h2><p>Sign in with your provisioned organization account.</p>
      {error && <div className="rw-sa-alert"><AlertTriangle size={16}/>{error}</div>}{notice && <div className="rw-sa-notice">{notice}</div>}
      <form onSubmit={signIn}><label>Email address<input type="email" autoComplete="username" value={identity.login} onChange={event => setIdentity({ ...identity, login: event.target.value })} required/></label><label>Password<input type="password" autoComplete="current-password" value={identity.password} onChange={event => setIdentity({ ...identity, password: event.target.value })} required minLength={12}/></label>
        <button className="rw-sa-primary" disabled={busy}>{busy ? 'Please wait…' : 'Sign in securely'}<ArrowRight size={17}/></button>
      </form>
      <small className="rw-sa-login-foot">Super Admin access is provisioned privately. Public registration cannot grant privileged access.</small>
    </section><div className="rw-sa-login-footer">RIGHTWEIGH · MOVE · LIFT · TRANSFORM <span>SECURE ORGANIZATION ACCESS</span></div>
  </main>;

  const sidebarCollapsed = !sidebarPinned && !sidebarHovered;
  return <main className={`rw-sa-app ${!sidebarPinned ? 'sidebar-auto' : ''}`} data-theme={theme}>
    <aside className={`rw-sa-sidebar ${sidebarCollapsed ? 'is-collapsed' : ''}`} onMouseEnter={() => setSidebarHovered(true)} onMouseLeave={() => setSidebarHovered(false)}><div className="rw-sa-sidebar-head"><a className="rw-sa-logo" href="/" title="Rightweigh Super Admin"><img src="/rightweigh-logo.png" alt="Rightweigh"/><span>SUPER ADMIN</span></a><button className="rw-sa-sidebar-toggle" type="button" aria-label={sidebarPinned ? 'Enable hover collapse' : 'Lock sidebar open'} title={sidebarPinned ? 'Auto-collapse on pointer leave · click to unlock' : 'Hover expands · click to lock open'} onClick={() => setSidebarPinned(value => !value)}>{sidebarPinned ? <PanelLeftClose size={18}/> : <PanelLeftOpen size={18}/>}<span className="rw-sa-toggle-state">{sidebarPinned ? 'Pinned open' : 'Auto · hover to open'}</span></button></div><div className="rw-sa-org-chip" title="Rightweigh · Organization-wide access"><span><Building2 size={17}/></span><div><b>Rightweigh</b><small>Organization-wide access</small></div><ChevronDown size={15}/></div>
      <nav aria-label="Super Admin sections">{navGroups.map(group => <section key={group.title}><small>{group.title}</small>{group.items.map(([label, Icon]) => <button key={label} title={label} aria-label={label} data-tooltip={label} className={screen === label ? 'active' : ''} onClick={() => navigate(label)}><Icon size={17}/><span>{label}</span>{label === 'Approvals' && <i className="rw-sa-nav-tag">Setup</i>}</button>)}</section>)}</nav>
      <div className="rw-sa-side-bottom"><div className="rw-sa-help" title="Admin guide and support" data-tooltip="Admin guide and support"><CircleHelp size={17}/><span><b>Need a hand?</b><small>Admin guide & support</small></span><ArrowRight size={15}/></div><button className="rw-sa-signout" title="Sign out" onClick={signOut}><LogOut size={17}/>Sign out</button><div className="rw-sa-user" title={`${admin.name} · Super Admin`}><span>{admin.name.split(' ').map(x => x[0]).join('').slice(0, 2)}</span><div><b>{admin.name}</b><small>Super Admin</small></div><ShieldCheck size={16}/></div></div>
    </aside>
    <section className="rw-sa-main"><header className="rw-sa-topbar"><div className="rw-sa-crumb"><span>Organization</span><i>/</i><b>{screen}</b></div><div className="rw-sa-top-right"><span className="rw-sa-live"><i/>Organization view</span><NotificationMenu items={saNotifications} onManage={() => navigate("Account & security")} onEmptyAction={() => navigate("Audit history")} emptyActionLabel="Open audit history"/><button aria-label="Toggle theme" title="Toggle light/dark mode" className="rw-sa-theme" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? <Sun size={16}/> : <Moon size={16}/>}<span>{theme === 'dark' ? 'Light' : 'Dark'}</span></button><span className="rw-sa-avatar">{admin.name.split(' ').map(x => x[0]).join('').slice(0, 2)}</span></div></header>
      <div className="rw-sa-content">{error && <div className="rw-sa-alert"><AlertTriangle size={17}/>{error}<button onClick={() => setError('')} aria-label="Dismiss"><X size={15}/></button></div>}{notice && <div className="rw-sa-notice"><Check size={16}/>{notice}<button onClick={() => setNotice('')} aria-label="Dismiss"><X size={15}/></button></div>}
        {screen === 'Executive dashboard' && <Dashboard data={data} navigate={navigate}/>}
        {screen === 'Branches' && <BranchList data={data} search={search} setSearch={setSearch} statusFilter={statusFilter} setStatusFilter={setStatusFilter} openCreate={startBranchCreate} openEdit={startBranchEdit} changeStatus={changeBranchStatus} busy={busy}/>}
        {screen === 'Branch admins' && <AdminList data={data} search={search} setSearch={setSearch} branchOptions={branchOptions} branchFilter={branchFilter} setBranchFilter={setBranchFilter} openCreate={startAdminCreate}/>}
        {screen === 'All users' && <UserList data={data} search={search} setSearch={setSearch} updateStatus={updateUserStatus} openMemberDetail={openMemberDetail} busy={busy} setPage={setPage} branchOptions={branchOptions} branchFilter={branchFilter} setBranchFilter={setBranchFilter} roleFilter={roleFilter} setRoleFilter={setRoleFilter} statusFilter={statusFilter} setStatusFilter={setStatusFilter} openCreateTrainer={startTrainerCreate}/>} 
        {screen === 'Organization profile' && <OrganizationForm data={data} save={saveOrganization} busy={busy}/>}
        {screen === 'Audit history' && <AuditList data={data} search={search} setSearch={setSearch} setPage={setPage}/>}
        {screen === 'System health' && <HealthView data={data}/>}
        {screen === 'Announcements' && <AnnouncementCenter data={data} branches={branchOptions} form={announcementForm} setForm={setAnnouncementForm} publish={publishAnnouncement} busy={busy}/>}
        {screen === 'Branch comparison' && <BranchComparison data={data}/>}
        {screen === 'Approvals' && <SetupNotice title="Approval workflows are not connected yet" body="The current shared database does not contain verified refund or cross-branch transfer request workflows. This center will show live requests after those workflows and their approval rules are implemented; no sample approvals are shown."/>}
        {screen === 'Account & security' && <AccountSecurity admin={admin} form={credentialsForm} setForm={setCredentialsForm} save={saveCredentials} busy={busy} theme={theme} setTheme={setTheme} notifications={notificationPrefs} setNotifications={value => { setNotificationPrefs(value); localStorage.setItem('rightweigh-super-admin-notifications', value ? 'on' : 'off'); }}/>}
      </div><footer className="rw-sa-footer"><span>RIGHTWEIGH · MOVE · LIFT · TRANSFORM</span><span>Organization administration · shared operational database</span></footer>
    </section>
    {modal === 'branch' && <div className="rw-sa-modal-shade" onMouseDown={event => { if (event.target === event.currentTarget) setModal(''); }}><form className="rw-sa-modal" onSubmit={saveBranch}><button type="button" className="rw-sa-close" onClick={() => setModal('')}><X size={18}/></button><span className="rw-sa-kicker">ORGANIZATION / BRANCHES</span><h2>{selectedBranch ? 'Edit branch' : 'Add a branch'}</h2><p>Operational changes are audited. Branch records are never deleted here.</p><div className="rw-sa-form-grid"><label>Branch name<input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required maxLength={120}/></label><label>Unique branch code<input value={form.code} onChange={e => setForm({ ...form, code: e.target.value })} required maxLength={32}/></label><label>Timezone<input value={form.timezone} onChange={e => setForm({ ...form, timezone: e.target.value })} required placeholder="Asia/Kolkata"/></label><label>Capacity<input type="number" min="1" value={form.capacity} onChange={e => setForm({ ...form, capacity: e.target.value })}/></label><label>Contact email<input type="email" value={form.contact_email} onChange={e => setForm({ ...form, contact_email: e.target.value })}/></label><label>Contact phone<input value={form.contact_phone} onChange={e => setForm({ ...form, contact_phone: e.target.value })}/></label><label>Opening date<input type="date" value={String(form.opens_on || '').slice(0, 10)} onChange={e => setForm({ ...form, opens_on: e.target.value })}/></label><label className="rw-sa-wide">Address<textarea rows="3" value={form.address} onChange={e => setForm({ ...form, address: e.target.value })}/></label></div><div className="rw-sa-modal-actions"><button type="button" className="rw-sa-secondary" onClick={() => setModal('')}>Cancel</button><button className="rw-sa-primary" disabled={busy}>{busy ? 'Saving…' : 'Save branch'}<ArrowRight size={16}/></button></div></form></div>}
    {modal === 'admin' && <div className="rw-sa-modal-shade" onMouseDown={event => { if (event.target === event.currentTarget) setModal(''); }}><form className="rw-sa-modal" onSubmit={createAdmin}><button type="button" className="rw-sa-close" onClick={() => setModal('')} aria-label="Close"><X size={18}/></button><span className="rw-sa-kicker">ORGANIZATION / IDENTITY</span><h2>Create Branch Admin</h2><p>Permissions are limited to the selected branch and role.</p><div className="rw-sa-form-grid"><label>Full name<input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required/></label><label>Email<input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} required/></label><label>Phone<input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })}/></label><label>Branch<select value={form.branch_id} onChange={e => setForm({ ...form, branch_id: e.target.value })} required><option value="">Choose branch</option>{branchOptions.filter(branch => branch.is_active).map(branch => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select></label><label>Role<select value={form.subrole} onChange={e => setForm({ ...form, subrole: e.target.value })}><option value="branch_manager">Branch manager</option><option value="reception">Reception</option><option value="finance">Finance</option></select></label><label>Initial password<input type="password" autoComplete="new-password" minLength="12" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} required/></label></div><div className="rw-sa-modal-actions"><button type="button" className="rw-sa-secondary" onClick={() => setModal('')}>Cancel</button><button className="rw-sa-primary" disabled={busy}>{busy ? 'Creating…' : 'Create account'}<ArrowRight size={16}/></button></div></form></div>}
    {modal === 'trainer' && <div className="rw-sa-modal-shade" onMouseDown={event => { if (event.target === event.currentTarget) setModal(''); }}><form className="rw-sa-modal" onSubmit={createTrainer}><button type="button" className="rw-sa-close" onClick={() => setModal('')} aria-label="Close"><X size={18}/></button><span className="rw-sa-kicker">ORGANIZATION / TRAINER ACCESS</span><h2>Create Trainer</h2><p>Create login credentials and attach the trainer to an active branch.</p><div className="rw-sa-form-grid"><label>Full name<input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required/></label><label>Email<input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} required/></label><label>Phone<input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })}/></label><label>Branch<select value={form.branch_id} onChange={e => setForm({ ...form, branch_id: e.target.value })} required><option value="">Choose branch</option>{branchOptions.filter(branch => branch.is_active).map(branch => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select></label><label>Job title<input value={form.job_title} onChange={e => setForm({ ...form, job_title: e.target.value })} required/></label><label>Specialization<input value={form.specialization} onChange={e => setForm({ ...form, specialization: e.target.value })} placeholder="Strength, yoga, nutrition…"/></label><label>Initial password<input type="password" autoComplete="new-password" minLength="12" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} required/></label></div><div className="rw-sa-modal-actions"><button type="button" className="rw-sa-secondary" onClick={() => setModal('')}>Cancel</button><button className="rw-sa-primary" disabled={busy}>{busy ? 'Creating…' : 'Create trainer'}<ArrowRight size={16}/></button></div></form></div>}
    {memberDetail && <MemberDetailsDialog detail={memberDetail} loading={memberDetailLoading} error={memberDetailError} attendancePage={memberAttendancePage} changeAttendancePage={changeMemberAttendancePage} close={() => { setMemberDetail(null); setMemberDetailError(''); }}/ >}
  </main>;
}

function PageTitle({ eyebrow, title, copy, action }) { return <div className="rw-sa-page-title"><div><span className="rw-sa-kicker">{eyebrow}</span><h1>{title}</h1><p>{copy}</p></div>{action}</div>; }
function AnnouncementCenter({ data, branches, form, setForm, publish, busy }) {
  return <><PageTitle eyebrow="GOVERNANCE / COMMUNICATIONS" title="Keep every branch aligned." copy="Publish an update directly to a selected Branch Admin workspace."/><div className="rw-sa-dashboard-grid"><form className="rw-sa-panel rw-sa-account-form" onSubmit={publish}><span className="rw-sa-kicker">NEW ANNOUNCEMENT</span><div className="rw-sa-form-grid"><label>Branch<select value={form.branch_id} onChange={e => setForm({ ...form, branch_id: e.target.value })} required><option value="">Choose branch</option>{branches.filter(branch => branch.is_active).map(branch => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select></label><label>Audience<select value={form.audience} onChange={e => setForm({ ...form, audience: e.target.value })}><option value="all">Everyone in branch</option><option value="staff">Branch staff</option><option value="trainers">Trainers</option><option value="members">Members</option></select></label><label className="rw-sa-wide">Title<input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} required maxLength={180} placeholder="e.g. Holiday timetable update"/></label><label className="rw-sa-wide">Message<textarea rows="5" value={form.body} onChange={e => setForm({ ...form, body: e.target.value })} required maxLength={4000} placeholder="Write the announcement for the branch team..."/></label><label>Expires on<input type="date" value={form.expires_at} onChange={e => setForm({ ...form, expires_at: e.target.value })}/></label></div><div className="rw-sa-profile-footer"><span>Branch Admins will see this in their notification bell and Announcements page.</span><button className="rw-sa-primary" disabled={busy}>{busy ? 'Publishing…' : 'Publish announcement'}<ArrowRight size={16}/></button></div></form><section className="rw-sa-panel"><div className="rw-sa-panel-heading"><div><span className="rw-sa-kicker">RECENT UPDATES</span><h2>Published announcements</h2></div><Mail size={18}/></div>{(data || []).map(item => <article className="rw-sa-signal" key={item.id}><span className="rw-sa-signal-dot blue"/><div><b>{item.title}</b><small>{item.branch_name || 'Branch'} · {item.audience} · {date(item.published_at)}</small><p>{item.body}</p></div></article>)}{!(data || []).length && <p className="rw-sa-empty">No announcements published yet.</p>}</section></div></>;
}
function Dashboard({ data, navigate }) {
  if (!data) return <div className="rw-sa-skeleton">Loading organization data…</div>;
  const stats = data.stats;
  const cards = [['Branches', stats.branches, `${fmt(stats.active_branches)} currently active`, Building2, 'indigo'], ['Members', stats.members, `${fmt(stats.active_members)} with current active membership`, Users, 'lime'], ['Club visits today', stats.check_ins_today, 'Recorded check-ins across all clubs', Activity, 'blue'], ['Branch Admins', stats.branch_admins, `${fmt(stats.trainers)} trainers across the network`, ShieldCheck, 'red'], ['New members', stats.new_members_this_month, 'Account joins this calendar month', ArrowUpRight, 'lime'], ['Upcoming renewals', stats.upcoming_renewals, 'Memberships expiring in 30 days', CreditCard, 'blue'], ['Support tickets', stats.open_support_tickets, 'Open or awaiting resolution', CircleHelp, 'red'], ['Low stock', stats.low_stock_items, 'Items at or below reorder level', Wallet, 'indigo']];
  return <><PageTitle eyebrow="RIGHTWEIGH / ORGANIZATION OVERVIEW" title="A clear view of every club." copy={`Live operational summary · ${date(data.as_of)}`} action={<button className="rw-sa-secondary" onClick={() => navigate('Branches')}>View branches<ArrowRight size={15}/></button>}/>
    <div className="rw-sa-stat-grid">{cards.map(([label, value, detail, Icon, color]) => <article key={label} title={`${label}: ${detail}`} aria-label={`${label}: ${detail}`} className="rw-sa-stat-card"><span className={`rw-sa-stat-icon ${color}`}><Icon size={19}/></span><span className="rw-sa-stat-label">{label}</span><strong>{fmt(value)}</strong><small>{detail}</small></article>)}</div>
    <div className="rw-sa-dashboard-grid"><section title="Club pulse · branch activity and capacity" aria-label="Club pulse, branch activity and capacity" className="rw-sa-panel rw-sa-branches-panel"><div className="rw-sa-panel-heading"><div><span className="rw-sa-kicker">BRANCH NETWORK</span><h2>Club pulse</h2></div><button title="View all branches" className="rw-sa-text-button" onClick={() => navigate('Branches')}>All branches<ArrowRight size={15}/></button></div>{(data.branches || []).map(branch => <div className="rw-sa-branch-row" key={branch.id}><span className={`rw-sa-branch-mark ${branch.is_active ? '' : 'inactive'}`}>{branch.name.slice(0, 1)}</span><div className="rw-sa-branch-name"><b>{branch.name}</b><small>{branch.code} · {branch.is_active ? 'Active' : 'Inactive'}</small></div><div className="rw-sa-branch-metric"><b>{fmt(branch.active_members_count)}</b><small>active members</small></div><div className="rw-sa-branch-metric"><b>{branch.capacity ? `${Math.round(Number(branch.active_members_count) / Number(branch.capacity) * 100)}%` : '—'}</b><small>capacity used</small></div><ArrowRight size={16}/></div>)}{!data.branches?.length && <p className="rw-sa-empty">No branches yet. Create the first club to start building organization records.</p>}</section>
      <section title="Operations snapshot · upcoming renewals, support, inventory and finance" aria-label="Operations snapshot" className="rw-sa-panel rw-sa-ops-panel"><span className="rw-sa-kicker">OPERATIONS SNAPSHOT</span><h2>Signals worth a look.</h2><div className="rw-sa-signal"><span className="rw-sa-signal-dot lime"/><div><b>Memberships nearing renewal</b><small>{fmt(stats.upcoming_renewals)} in the next 30 days</small></div><ArrowRight size={15}/></div><div className="rw-sa-signal"><span className="rw-sa-signal-dot red"/><div><b>Support needs follow-up</b><small>{fmt(stats.open_support_tickets)} open organization-wide</small></div><ArrowRight size={15}/></div><div className="rw-sa-signal"><span className="rw-sa-signal-dot blue"/><div><b>Inventory below reorder level</b><small>{fmt(stats.low_stock_items)} active items</small></div><ArrowRight size={15}/></div><div className="rw-sa-finance-note"><Wallet size={16}/><span><b>Financial totals are not connected</b><small>{data.finance_note}</small></span></div></section></div>
    <div className="rw-sa-formula-note"><FileClock size={15}/><span><b>Metric definitions</b> {data.formula_notes?.join(' ')}</span></div>
  </>;
}
function SearchBox({ value, onChange, placeholder = 'Search records…' }) { return <label className="rw-sa-search"><Search size={16}/><input value={value} onChange={event => onChange(event.target.value)} placeholder={placeholder}/><kbd>⌘ K</kbd></label>; }
function FilterSelect({ value, onChange, options, label }) { return <label className="rw-sa-filter"><span>{label}</span><select value={value} onChange={event => onChange(event.target.value)}>{options.map(([key, name]) => <option key={key || 'all'} value={key}>{name}</option>)}</select></label>; }
function BranchList({ data, search, setSearch, statusFilter, setStatusFilter, openCreate, openEdit, changeStatus, busy }) {
  return <><PageTitle eyebrow="ORGANIZATION / BRANCH MANAGEMENT" title="Every club, in one place." copy="Manage locations, operating details and access. Branch records remain preserved when a club is deactivated." action={<button className="rw-sa-primary" onClick={openCreate}><Plus size={16}/>Add branch</button>}/><div className="rw-sa-toolbar"><SearchBox value={search} onChange={setSearch} placeholder="Search by branch name or code…"/><FilterSelect label="Status" value={statusFilter} onChange={setStatusFilter} options={[['','All branches'],['active','Active'],['inactive','Inactive']]}/><span className="rw-sa-result-count">{data?.total ?? 0} branches</span></div><div className="rw-sa-table-wrap"><table><thead><tr><th>Branch</th><th>Members</th><th>Trainers</th><th>Admins</th><th>Capacity</th><th>Status</th><th/></tr></thead><tbody>{(data?.data || []).map(branch => <tr key={branch.id}><td><div className="rw-sa-table-main"><span className="rw-sa-branch-mark">{branch.name.slice(0, 1)}</span><span><b>{branch.name}</b><small>{branch.code}</small></span></div></td><td>{fmt(branch.members_count)}</td><td>{fmt(branch.trainers_count)}</td><td>{fmt(branch.admins_count)}</td><td>{branch.capacity ? fmt(branch.capacity) : 'Not set'}</td><td><span className={`rw-sa-status ${branch.is_active ? 'active' : 'inactive'}`}><i/>{branch.is_active ? 'Active' : 'Inactive'}</span></td><td><div className="rw-sa-row-actions"><button onClick={() => openEdit(branch)}>Edit</button><button disabled={busy} onClick={() => changeStatus(branch)}>{branch.is_active ? 'Deactivate' : 'Activate'}</button></div></td></tr>)}</tbody></table>{!data?.data?.length && <div className="rw-sa-empty">No matching branches found.</div>}</div></>;
}
function AdminList({ data, search, setSearch, branchOptions, branchFilter, setBranchFilter, openCreate }) { return <><PageTitle eyebrow="IDENTITY / BRANCH ACCESS" title="The people running each club." copy="Provision and review Branch Admin access with explicit branch scope and subrole permissions." action={<button className="rw-sa-primary" onClick={openCreate}><Plus size={16}/>Create Branch Admin</button>}/><div className="rw-sa-toolbar"><SearchBox value={search} onChange={setSearch} placeholder="Search administrators…"/><FilterSelect label="Branch" value={branchFilter} onChange={setBranchFilter} options={[['','All branches'],...branchOptions.map(branch => [String(branch.id),branch.name])]}/><span className="rw-sa-result-count">{data?.total ?? 0} assignments</span></div><div className="rw-sa-table-wrap"><table><thead><tr><th>Administrator</th><th>Branch</th><th>Subrole</th><th>Permission summary</th><th>Status</th></tr></thead><tbody>{(data?.data || []).map(admin => <tr key={`${admin.id}-${admin.branch_id}`}><td><div className="rw-sa-person-cell"><span className="rw-sa-person-avatar">{admin.name.split(' ').map(x => x[0]).join('').slice(0, 2)}</span><span><b>{admin.name}</b><small>{admin.email}</small></span></div></td><td>{admin.branch_name}</td><td><span className="rw-sa-role-pill">{admin.subrole.replaceAll('_', ' ')}</span></td><td>{(JSON.parse(admin.permissions || '[]').length)} explicit permissions</td><td><span className={`rw-sa-status ${admin.is_active ? 'active' : 'inactive'}`}><i/>{admin.is_active ? 'Active' : 'Suspended'}</span></td></tr>)}</tbody></table>{!data?.data?.length && <div className="rw-sa-empty">No Branch Admin assignments found.</div>}</div></>; }
function UserList({ data, search, setSearch, updateStatus, openMemberDetail, busy, setPage, branchOptions, branchFilter, setBranchFilter, roleFilter, setRoleFilter, statusFilter, setStatusFilter, openCreateTrainer }) { const rows = data?.data || []; return <><PageTitle eyebrow="IDENTITY / ORGANIZATION DIRECTORY" title="A safer view of every account." copy="Open a member profile for membership, attendance, training, hydration and consent history. Authentication secrets are never exposed." action={<button className="rw-sa-primary" onClick={openCreateTrainer}><Plus size={16}/>Create Trainer</button>}/><div className="rw-sa-toolbar rw-sa-user-toolbar"><SearchBox value={search} onChange={setSearch} placeholder="Search name, email or phone…"/><FilterSelect label="Role" value={roleFilter} onChange={setRoleFilter} options={[['','All roles'],['super_admin','Super Admin'],['branch_admin','Branch Admin'],['trainer','Trainer'],['member','Member']]}/><FilterSelect label="Branch" value={branchFilter} onChange={setBranchFilter} options={[['','All branches'],...branchOptions.map(branch => [String(branch.id),branch.name])]}/><FilterSelect label="Status" value={statusFilter} onChange={setStatusFilter} options={[['','All status'],['active','Active'],['inactive','Suspended']]}/><span className="rw-sa-result-count">{data?.total ?? 0} accounts</span></div><div className="rw-sa-table-wrap"><table><thead><tr><th>Person</th><th>Role</th><th>Home branch</th><th>Joined</th><th>Status</th><th/></tr></thead><tbody>{rows.map(user => <tr key={user.id}><td><div className="rw-sa-person-cell"><span className="rw-sa-person-avatar">{user.name.split(' ').map(x => x[0]).join('').slice(0, 2)}</span><span><button type="button" className="rw-sa-user-detail-link" onClick={() => user.role === 'member' && openMemberDetail(user)} disabled={user.role !== 'member'} title={user.role === 'member' ? 'Open full member profile' : 'Detailed profile is available for member accounts'}><b>{user.name}</b></button><small>{user.email || user.phone || 'No contact details'}</small></span></div></td><td><span className="rw-sa-role-pill">{user.role.replaceAll('_', ' ')}</span></td><td>{user.branch_name || 'Organization-wide'}</td><td>{date(user.created_at)}</td><td><span className={`rw-sa-status ${user.is_active ? 'active' : 'inactive'}`}><i/>{user.is_active ? 'Active' : 'Suspended'}</span></td><td>{user.role !== 'super_admin' && <div className="rw-sa-row-actions"><button className="rw-sa-row-link" disabled={busy} onClick={() => updateStatus(user)}>{user.is_active ? 'Suspend' : 'Activate'}</button>{user.role === 'member' && <button className="rw-sa-row-link" onClick={() => openMemberDetail(user)}>View details</button>}</div>}</td></tr>)}</tbody></table>{!rows.length && <div className="rw-sa-empty">No accounts match your search.</div>}</div><div className="rw-sa-pagination"><button disabled={!data?.prev_page_url} onClick={() => setPage(Math.max(1, (data?.current_page || 1) - 1))}>Previous</button><span>Page {data?.current_page || 1} of {data?.last_page || 1}</span><button disabled={!data?.next_page_url} onClick={() => setPage((data?.current_page || 1) + 1)}>Next</button></div></>; }

function MemberDetailsDialog({ detail, loading, error, attendancePage, changeAttendancePage, close }) {
  const member = detail.member || {};
  const visits = detail.attendance?.summary || {};
  const consents = detail.consents || [];
  const consentTypes = ['terms', 'privacy', 'health', 'ai', 'progress_photo'];
  return <div className="rw-sa-modal-shade rw-sa-member-shade" onMouseDown={event => { if (event.target === event.currentTarget) close(); }} onKeyDown={event => { if (event.key === 'Escape') close(); }}><section className="rw-sa-modal rw-sa-member-dialog" role="dialog" aria-modal="true" aria-labelledby="member-detail-title"><button type="button" className="rw-sa-close" onClick={close} aria-label="Close member details"><X size={18}/></button><span className="rw-sa-kicker">MEMBER RECORD / #{member.member_code || member.id}</span><h2 id="member-detail-title">{member.name}</h2><p>Full member profile and activity from the shared Rightweigh database.</p>{error && <div className="rw-sa-alert"><AlertTriangle size={16}/>{error}</div>}{loading ? <div className="rw-sa-member-loading"><span className="rw-sa-pulse"/>Loading member records…</div> : <>
    <div className="rw-sa-member-contact"><span><Mail size={15}/>{member.email || 'Email not provided'}</span><span><Phone size={15}/>{member.phone || 'Phone not provided'}</span><span><Building2 size={15}/>{member.branch_name || 'Branch not assigned'}</span><span><CalendarDays size={15}/>Joined {date(member.created_at)}</span></div>
    <div className="rw-sa-member-stats"><article><span>All visits</span><b>{fmt(visits.total_visits)}</b><small>Last visit: {date(visits.last_visit)}</small></article><article><span>Memberships</span><b>{fmt(detail.memberships?.length)}</b><small>{detail.memberships?.find(item => item.status === 'active')?.plan_name || 'No active plan'}</small></article><article><span>Workout sessions</span><b>{fmt(detail.workouts?.length)}</b><small>Up to 50 latest sessions</small></article><article><span>Hydration logged</span><b>{(Number(detail.hydration?.summary?.total_millilitres || 0) / 1000).toFixed(1)} L</b><small>{fmt(detail.hydration?.summary?.entries)} entries</small></article></div>
    <div className="rw-sa-member-grid"><section className="rw-sa-member-section"><h3><BadgeCheck size={16}/>Member profile</h3><dl><dt>Account status</dt><dd>{member.is_active ? 'Active' : 'Suspended'}</dd><dt>Email verified</dt><dd>{member.email_verified_at ? date(member.email_verified_at) : 'Not verified'}</dd><dt>Emergency contact</dt><dd>{member.emergency_contact_name || 'Not provided'}{member.emergency_contact_phone ? ` · ${member.emergency_contact_phone}` : ''}</dd><dt>Checked in now</dt><dd>{fmt(visits.currently_checked_in)}</dd></dl></section>
      <section className="rw-sa-member-section"><h3><CreditCard size={16}/>Membership history</h3>{detail.memberships?.length ? <div className="rw-sa-member-list">{detail.memberships.map(item => <article key={item.id}><b>{item.plan_name || 'Membership plan'} <span className={`rw-sa-role-pill ${item.status === 'active' ? 'is-member-active' : ''}`}>{item.status.replaceAll('_', ' ')}</span></b><small>{item.branch_name || 'Branch'} · {item.starts_on || 'Start not set'} – {item.expires_on || 'No expiry'}</small><small>{money(item.price_paise)} · Added {date(item.created_at)}</small></article>)}</div> : <p className="rw-sa-member-empty">No memberships recorded.</p>}</section>
      <section className="rw-sa-member-section rw-sa-member-wide"><h3><Activity size={16}/>Attendance history <small>Page {fmt(detail.attendance?.records?.current_page)} · {fmt(detail.attendance?.records?.total)} total visits</small></h3>{detail.attendance?.records?.data?.length ? <><div className="rw-sa-member-table"><table><thead><tr><th>Check-in</th><th>Check-out</th><th>Branch</th><th>Source</th><th>Result</th></tr></thead><tbody>{detail.attendance.records.data.map(item => <tr key={item.id}><td>{date(item.checked_in_at)}</td><td>{date(item.checked_out_at)}</td><td>{item.branch_name || '—'}</td><td>{item.source?.replaceAll('_', ' ') || '—'}</td><td>{item.result?.replaceAll('_', ' ') || '—'}</td></tr>)}</tbody></table></div><div className="rw-sa-member-pager"><button type="button" className="rw-sa-secondary" disabled={!detail.attendance.records.prev_page_url || loading} onClick={() => changeAttendancePage(attendancePage - 1)}>Previous visits</button><span>Page {detail.attendance.records.current_page} of {detail.attendance.records.last_page}</span><button type="button" className="rw-sa-secondary" disabled={!detail.attendance.records.next_page_url || loading} onClick={() => changeAttendancePage(attendancePage + 1)}>More visits</button></div></> : <p className="rw-sa-member-empty">No check-ins recorded for this member.</p>}</section>
      <section className="rw-sa-member-section"><h3><Dumbbell size={16}/>Trainer & workouts</h3>{detail.trainer_assignments?.length ? <div className="rw-sa-member-list">{detail.trainer_assignments.map(item => <article key={item.id}><b>{item.trainer_name}</b><small>{item.status} · {item.branch_name || 'Branch'} · Since {date(item.started_at)}</small></article>)}</div> : <p className="rw-sa-member-empty">No trainer assigned.</p>}{detail.workouts?.length ? <div className="rw-sa-member-list">{detail.workouts.map(item => <article key={item.id}><b>{item.plan_name}</b><small>{item.status} · {date(item.started_at)}{item.ended_at ? ` – ${date(item.ended_at)}` : ''}</small>{item.performance_log && <small>Session log: {JSON.stringify(item.performance_log)}</small>}</article>)}</div> : <p className="rw-sa-member-empty">No workout sessions recorded.</p>}{detail.trainer_plans?.length > 0 && <div className="rw-sa-member-list">{detail.trainer_plans.map(item => <details key={item.id}><summary>{item.title} · {item.status} · Coach {item.trainer_name}</summary><pre>{JSON.stringify({ description: item.description, schedule: item.schedule, exercises: item.exercises }, null, 2)}</pre></details>)}</div>}{detail.assessments?.length > 0 && <div className="rw-sa-member-list">{detail.assessments.map(item => <details key={item.id}><summary>Assessment · {item.status} · {item.trainer_name} · {date(item.created_at)}</summary><pre>{JSON.stringify({ answers: item.answers, safety_note: item.safety_note }, null, 2)}</pre></details>)}</div>}</section>
      <section className="rw-sa-member-section"><h3><Droplets size={16}/>Hydration logs</h3>{detail.hydration?.records?.length ? <div className="rw-sa-member-list">{detail.hydration.records.map(item => <article key={item.id}><b>{(Number(item.millilitres) / 1000).toFixed(2)} L</b><small>{date(item.logged_at)}</small></article>)}</div> : <p className="rw-sa-member-empty">No hydration entries recorded.</p>}</section>
      <section className="rw-sa-member-section"><h3><Clock3 size={16}/>Membership freezes</h3>{detail.membership_freezes?.length ? <div className="rw-sa-member-list">{detail.membership_freezes.map(item => <article key={item.id}><b>{item.status} · {item.starts_on} to {item.ends_on}</b><small>{item.reason || 'No reason supplied'}{item.reviewer_name ? ` · Reviewed by ${item.reviewer_name}` : ''}</small></article>)}</div> : <p className="rw-sa-member-empty">No freeze requests recorded.</p>}</section>
      <section className="rw-sa-member-section rw-sa-member-wide"><h3><ShieldCheck size={16}/>Consent & privacy history</h3><div className="rw-sa-consent-grid">{consentTypes.map(type => { const event = consents.find(item => item.consent_type === type); const legacyKey = ({ terms: 'terms_accepted_at', privacy: 'privacy_accepted_at', health: 'health_consent_at', ai: 'ai_consent_at', progress_photo: 'progress_photo_consent_at' })[type]; const legacy = member[legacyKey]; return <article key={type}><b>{type.replaceAll('_', ' ')}</b><span>{event ? (event.granted ? 'Granted' : 'Withdrawn') : legacy ? 'Accepted' : 'Not recorded'}</span><small>{event ? `${event.policy_version} · ${date(event.effective_at)}` : legacy ? date(legacy) : '—'}</small></article>; })}</div></section>
    </div></>}</section></div>;
}
function AccountSecurity({ admin, form, setForm, save, busy, theme, setTheme, notifications, setNotifications }) {
  return <><PageTitle eyebrow="SUPER ADMIN / ACCOUNT SECURITY" title="Keep your access under your control." copy="Update the email used to sign in, rotate your password, and set this workspace’s preferences."/><form className="rw-sa-panel rw-sa-account-form" onSubmit={save}><span className="rw-sa-kicker">LOGIN CREDENTIALS</span><div className="rw-sa-form-grid"><label>Login email<input type="email" autoComplete="username" value={form.email} onChange={event => setForm({ ...form, email: event.target.value })} required/></label><label>Current password<input type="password" autoComplete="current-password" value={form.current_password} onChange={event => setForm({ ...form, current_password: event.target.value })} required/></label><label>New password <small>(leave blank to keep current)</small><input type="password" autoComplete="new-password" minLength="12" value={form.new_password} onChange={event => setForm({ ...form, new_password: event.target.value })}/></label><label>Confirm new password<input type="password" autoComplete="new-password" minLength="12" value={form.new_password_confirmation} onChange={event => setForm({ ...form, new_password_confirmation: event.target.value })} required={Boolean(form.new_password)}/></label></div><div className="rw-sa-account-divider"><span><b>Workspace appearance</b><small>Light is the default; switch only when you prefer dark mode.</small></span><button type="button" className="rw-sa-secondary" onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}>{theme === 'light' ? 'Use dark mode' : 'Use light mode'}</button></div><label className="rw-sa-account-divider"><span><b>Operational alerts</b><small>Show support, renewal and low-stock signals in the notification menu.</small></span><input type="checkbox" checked={notifications} onChange={event => setNotifications(event.target.checked)}/></label><div className="rw-sa-profile-footer"><span>Signed in as {admin.email}. Password changes require the current password and are written to audit history.</span><button className="rw-sa-primary" disabled={busy}>{busy ? 'Saving…' : 'Save credentials'}<ArrowRight size={16}/></button></div></form></>;
}

function OrganizationForm({ data, save, busy }) { if (!data) return <div className="rw-sa-skeleton">Loading organization profile…</div>; const fields = [['name', 'Organization name'], ['legal_name', 'Legal business name'], ['contact_email', 'Contact email'], ['contact_phone', 'Contact phone'], ['website', 'Website'], ['tax_registration_number', 'Tax registration number'], ['currency', 'Default currency'], ['timezone', 'Default timezone'], ['language', 'Default language'], ['financial_year_start', 'Financial year begins (MM-DD)'], ['invoice_prefix', 'Invoice prefix']]; return <><PageTitle eyebrow="ORGANIZATION / PROFILE" title="Set the details behind the brand." copy="Organization configuration is shared by authorized workspaces. Changes are audit logged."/><form className="rw-sa-panel rw-sa-profile-form" onSubmit={save}><div className="rw-sa-form-grid">{fields.map(([key, label]) => <label key={key}>{label}<input name={key} defaultValue={data[key] || ''} required={['name', 'currency', 'timezone', 'language', 'financial_year_start', 'invoice_prefix'].includes(key)}/></label>)}<label className="rw-sa-wide">Registered address<textarea name="address" rows="3" defaultValue={data.address || ''}/></label></div><div className="rw-sa-profile-footer"><span>Defaults are proposals until the organization confirms tax and finance settings.</span><button className="rw-sa-primary" disabled={busy}>{busy ? 'Saving…' : 'Save profile'}<ArrowRight size={16}/></button></div></form></>; }
function AuditList({ data, search, setSearch, setPage }) { return <><PageTitle eyebrow="GOVERNANCE / IMMUTABLE HISTORY" title="Administrative actions, accounted for." copy="Sign-ins, branch changes, identity changes and organization settings. This ledger has no ordinary edit or delete action."/><div className="rw-sa-toolbar"><SearchBox value={search} onChange={setSearch} placeholder="Search action, record or actor…"/><span className="rw-sa-result-count">{data?.total ?? 0} events</span></div><div className="rw-sa-table-wrap"><table><thead><tr><th>Action</th><th>Actor</th><th>Record</th><th>Summary</th><th>Time</th></tr></thead><tbody>{(data?.data || []).map(row => <tr key={row.id}><td><span className="rw-sa-action-pill">{row.action}</span></td><td>{row.actor_name || 'System'}<small>{row.actor_email}</small></td><td>{row.subject_type}{row.subject_id ? ` · #${row.subject_id}` : ''}</td><td className="rw-sa-summary-cell">{row.summary}</td><td>{date(row.created_at)}</td></tr>)}</tbody></table>{!data?.data?.length && <div className="rw-sa-empty">No Super Admin audit events have been recorded yet.</div>}</div><div className="rw-sa-pagination"><button disabled={!data?.prev_page_url} onClick={() => setPage(Math.max(1, (data?.current_page || 1) - 1))}>Previous</button><span>Page {data?.current_page || 1} of {data?.last_page || 1}</span><button disabled={!data?.next_page_url} onClick={() => setPage((data?.current_page || 1) + 1)}>Next</button></div></>; }
function HealthView({ data }) { if (!data) return <div className="rw-sa-skeleton">Checking available system services…</div>; const items = Object.entries(data.checks || {}); return <><PageTitle eyebrow="GOVERNANCE / SERVICE STATUS" title="What is actually connected." copy={`Checks last refreshed ${date(data.checked_at)}. Configured-but-unverified services are not shown as healthy.`}/><div className="rw-sa-health-grid">{items.map(([name, info]) => <article className="rw-sa-health-card" key={name}><span className={`rw-sa-health-dot ${info.status}`}/><div><b>{name.replaceAll('_', ' ')}</b><small>{info.driver ? `${info.status.replaceAll('_', ' ')} · ${info.driver}` : info.status.replaceAll('_', ' ')}</small>{info.checked_at && <small>Checked {date(info.checked_at)}</small>}</div><span className={`rw-sa-health-status ${info.status}`}>{info.status.replaceAll('_', ' ')}</span></article>)}</div><div className="rw-sa-health-note"><Database size={18}/><div><b>Health checks only expose service availability.</b><small>Credentials, database names and infrastructure secrets are intentionally not returned.</small></div></div></>; }
function BranchComparison({ data }) { return <><PageTitle eyebrow="OVERVIEW / BRANCH COMPARISON" title="Compare the network on real data." copy="Only shared operational metrics currently available are shown. Revenue, retention and utilization rankings need their source workflows first."/><div className="rw-sa-table-wrap"><table><thead><tr><th>Branch</th><th>Status</th><th>Members</th><th>Active members</th><th>Capacity</th><th>Occupancy</th></tr></thead><tbody>{(data?.data || []).map(branch => <tr key={branch.id}><td><b>{branch.name}</b><small>{branch.code}</small></td><td>{branch.is_active ? 'Active' : 'Inactive'}</td><td>{fmt(branch.members_count)}</td><td>{fmt(branch.active_members_count)}</td><td>{branch.capacity ? fmt(branch.capacity) : 'Not configured'}</td><td>{branch.capacity ? `${Math.round(Number(branch.active_members_count) / Number(branch.capacity) * 100)}%` : 'Not available'}</td></tr>)}</tbody></table></div><div className="rw-sa-formula-note"><AlertTriangle size={15}/><span>Occupancy shown here uses active members divided by branch capacity as a static planning ratio. Real-time occupancy requires access check-out events; no branch ranking is implied.</span></div></>; }
function SetupNotice({ title, body }) { return <><PageTitle eyebrow="GOVERNANCE / CENTRAL APPROVALS" title={title} copy="A unified approval inbox will not fabricate pending requests."/><section className="rw-sa-panel rw-sa-setup"><span><ClipboardList size={24}/></span><div><h2>Live approval sources are not available</h2><p>{body}</p><small>Required next workflows: refund request and verification, cross-branch transfer request, policy thresholds, duplicate processing protection, decision audit history.</small></div></section></>; }
