import { useEffect, useMemo, useState } from 'react';
import { Activity, Apple, ArrowDownRight, ArrowRight, Bell, Bot, CalendarDays, Camera, Check, ChevronDown, CircleHelp, Clock3, CreditCard, Cpu, Dumbbell, Droplets, FileText, Flame, HeartPulse, Home, LockKeyhole, LogOut, Menu, MessageCircle, Moon, MoreHorizontal, PanelLeftClose, PanelLeftOpen, Plus, Receipt, Send, Settings, ShieldCheck, Sparkles, Sun, UserRound, Users, Watch, Wifi, X } from 'lucide-react';
import QRCode from 'qrcode';
import './member.css';
import './member-auth.css';

const navGroups = [
  { label: 'OVERVIEW', items: [['Dashboard', Home], ['My Workout', Dumbbell], ['Exercise Library', Activity], ['Workout History', Clock3]] },
  { label: 'MY FITNESS', items: [['Nutrition & Meals', Apple], ['Food Diary', FileText], ['Hydration', Droplets], ['My Progress', HeartPulse]] },
  { label: 'TRAINING', items: [['My Trainer', UserRound], ['AI Coach', Bot], ['Pose Tracking', Camera], ['Group Classes', Users], ['Booking Calendar', CalendarDays], ['Attendance', Check]] },
  { label: 'MEMBERSHIP', items: [['My Membership', CreditCard], ['Digital Card', ShieldCheck], ['Payments', FileText]] },
  { label: 'SUPPORT', items: [['Messages', MessageCircle], ['Help & Support', CircleHelp], ['Connected Devices', Watch], ['Profile & Settings', Settings]] },
];
const initialState = { water: 0, workoutDone: false, weekly: [0, 0, 0, 0, 0, 0, 0], theme: 'light' };
const loadState = () => { try { return { ...initialState, ...JSON.parse(localStorage.getItem('rightweigh-member-state') || '{}'), theme: localStorage.getItem('rightweigh-member-theme-v2') || 'light' }; } catch { return { ...initialState, theme: localStorage.getItem('rightweigh-member-theme-v2') || 'light' }; } };
const today = new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());
const API_BASE = (import.meta.env.VITE_API_BASE_URL || 'https://rightweigh-core-api.onrender.com').replace(/\/$/, '');
const TOKEN_KEY = 'rightweigh-member-token';
async function memberRequest(path, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const token = localStorage.getItem(TOKEN_KEY);
  const headers = { Accept: 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...options.headers };
  return fetch(`${API_BASE}${path}`, { ...options, method, headers });
}

function Ring({ value, label }) {
  return <div className="member-ring" style={{ '--progress': `${value}%` }} aria-label={`${value}% ${label}`}><div><strong>{value}<small>%</small></strong><span>{label}</span></div></div>;
}

export default function MemberPortal() {
  const [state, setState] = useState(loadState);
  const [active, setActive] = useState('Dashboard');
  const [menuOpen, setMenuOpen] = useState(false);
  const [sidebarPinned, setSidebarPinned] = useState(() => localStorage.getItem('rightweigh-member-sidebar') !== 'auto');
  const [sidebarHovered, setSidebarHovered] = useState(false);
  const [toast, setToast] = useState('');
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notificationsAllowed, setNotificationsAllowed] = useState(() => localStorage.getItem('rightweigh-member-notification-setting') !== 'off');
  const [openNotification, setOpenNotification] = useState(null);
  const [notifications, setNotifications] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('rightweigh-member-notifications') || 'null');
      return Array.isArray(saved) ? saved : [];
    } catch { return []; }
  });
  const [waterInput, setWaterInput] = useState('');
  const [foodEntries, setFoodEntries] = useState(() => { try { return JSON.parse(localStorage.getItem('rightweigh-food-diary') || '[]'); } catch { return []; } });
  const [foodForm, setFoodForm] = useState({ meal: '', time: 'Breakfast', notes: '' });
  const [exerciseQuery, setExerciseQuery] = useState('');
  const [exerciseFilter, setExerciseFilter] = useState('All');
  const [workoutRunning, setWorkoutRunning] = useState(false);
  const [workoutElapsed, setWorkoutElapsed] = useState(0);
  const [workoutStartedAt, setWorkoutStartedAt] = useState(null);
  const [restRemaining, setRestRemaining] = useState(0);
  const [search, setSearch] = useState('');
  const [openDialog, setOpenDialog] = useState('');
  const [message, setMessage] = useState('');
  const [messageFile, setMessageFile] = useState(null);
  const [authToken, setAuthToken] = useState(() => Boolean(localStorage.getItem(TOKEN_KEY)));
  const [authMode, setAuthMode] = useState(() => new URLSearchParams(window.location.search).get('mode') === 'register' ? 'register' : 'login');
  const [authRegistrationStep, setAuthRegistrationStep] = useState(1);
  const [authLoading, setAuthLoading] = useState(true);
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authNotice, setAuthNotice] = useState('');
  const [developmentOtp, setDevelopmentOtp] = useState('');
  const [authMember, setAuthMember] = useState(null);
  const [apiDashboard, setApiDashboard] = useState(null);
  const [runningSessionId, setRunningSessionId] = useState(null);
  const [memberRecords, setMemberRecords] = useState({ memberships: [], plans: [], attendance: [] });
  const [recordsLoading, setRecordsLoading] = useState(false);
  const [qrCode, setQrCode] = useState('');
  const [qrStatus, setQrStatus] = useState('');
  const [branches, setBranches] = useState([]);
  const [moduleData, setModuleData] = useState({ trainer: [], tickets: [], exercises: [], nutrition: [] });
  const [moduleLoading, setModuleLoading] = useState(false);
  const [trainerLoading, setTrainerLoading] = useState(false);
  const [profileForm, setProfileForm] = useState({ blood_group: '', profile_photo: null });
  const [accountForm, setAccountForm] = useState({ name: '', phone: '', current_password: '', new_password: '', new_password_confirmation: '' });
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [authForm, setAuthForm] = useState({ name: '', email: '', phone: '', password: '', password_confirmation: '', branch_id: '', terms_accepted: false, privacy_accepted: false, health_consent: false, ai_consent: false, progress_photo_consent: false, code: '' });
  const liveMode = Boolean(authToken);

  useEffect(() => { localStorage.setItem('rightweigh-member-state', JSON.stringify(state)); }, [state]);
  useEffect(() => { if (!workoutRunning || !workoutStartedAt) return undefined; const timer = setInterval(() => setWorkoutElapsed(Math.floor((Date.now() - workoutStartedAt) / 1000)), 1000); return () => clearInterval(timer); }, [workoutRunning, workoutStartedAt]);
  useEffect(() => { if (!restRemaining) return undefined; const timer = setInterval(() => setRestRemaining(value => Math.max(0, value - 1)), 1000); return () => clearInterval(timer); }, [restRemaining]);
  useEffect(() => { localStorage.setItem('rightweigh-member-notifications', JSON.stringify(notifications)); }, [notifications]);
  useEffect(() => { localStorage.setItem('rightweigh-food-diary', JSON.stringify(foodEntries)); }, [foodEntries]);
  useEffect(() => { document.documentElement.dataset.memberTheme = state.theme; localStorage.setItem('rightweigh-member-theme-v2', state.theme); }, [state.theme])
  useEffect(() => { localStorage.setItem("rightweigh-member-sidebar", sidebarPinned ? "pinned" : "auto"); }, [sidebarPinned]);
  useEffect(() => { if (!toast) return; const timer = window.setTimeout(() => setToast(''), 2600); return () => clearTimeout(timer); }, [toast]);
  useEffect(() => {
    if (!authToken) { setAuthLoading(false); return; }
    let mounted = true;
    Promise.all([memberRequest('/api/v1/me'), memberRequest('/api/v1/member/dashboard')])
      .then(async ([meResponse, dashboardResponse]) => {
        if (!meResponse.ok || !dashboardResponse.ok) throw new Error('Your session expired. Sign in again.');
        return Promise.all([meResponse.json(), dashboardResponse.json()]);
      })
      .then(([member, dashboard]) => { if (mounted) { setAuthMember(member); setProfileForm(current => ({ ...current, blood_group: member.blood_group || '' })); setAccountForm(current => ({ ...current, name: member.name || '', phone: member.phone || '' })); setApiDashboard(dashboard); } })
      .catch(() => { if (mounted) { localStorage.removeItem(TOKEN_KEY); setAuthToken(false); } })
      .finally(() => { if (mounted) setAuthLoading(false); });
    return () => { mounted = false; };
  }, [authToken]);
  useEffect(() => {
    if (openDialog !== 'qr' || !authToken) { setQrCode(''); setQrStatus(''); return; }
    let activeRequest = true;
    setQrStatus('loading');
    memberRequest('/api/v1/member/qr-token', { method: 'POST' })
      .then(async response => { const result = await response.json(); if (!response.ok) throw new Error(result.message || 'A check-in pass is unavailable.'); return result; })
      .then(result => QRCode.toDataURL(result.token, { width: 208, margin: 1, color: { dark: '#10141d', light: '#ffffff' } }))
      .then(url => { if (activeRequest) { setQrCode(url); setQrStatus('ready'); } })
      .catch(error => { if (activeRequest) { setQrCode(''); setQrStatus(error.message || 'A check-in pass is unavailable.'); } });
    return () => { activeRequest = false; };
  }, [openDialog, authToken]);
  useEffect(() => {
    if (authMode !== 'register') return;
    fetch(`${API_BASE}/api/v1/branches`, { headers: { Accept: 'application/json' } })
      .then(response => response.ok ? response.json() : [])
      .then(rows => setBranches(Array.isArray(rows) && rows.length ? rows : [
        { id: 1, name: 'jagdish trading company' },
        { id: 2, name: 'jbl' },
      ]))
      .catch(() => setBranches([
        { id: 1, name: 'jagdish trading company' },
        { id: 2, name: 'jbl' },
      ]));
  }, [authMode]);
  useEffect(() => {
    const paths = { 'My Membership': ['memberships', '/api/v1/member/memberships'], 'Explore Membership Plans': ['plans', '/api/v1/member/plans'], Attendance: ['attendance', '/api/v1/member/attendance'] };
    const request = paths[active];
    if (!liveMode || !request) return;
    let mounted = true;
    setRecordsLoading(true);
    memberRequest(request[1]).then(async response => { if (!response.ok) throw new Error('Member records are temporarily unavailable.'); return response.json(); })
      .then(rows => { if (mounted) setMemberRecords(current => ({ ...current, [request[0]]: rows })); })
      .catch(error => { if (mounted) notify(error.message); })
      .finally(() => { if (mounted) setRecordsLoading(false); });
    return () => { mounted = false; };
  }, [active, liveMode]);
  useEffect(() => {
    if (!liveMode) { setTrainerLoading(false); return undefined; }
    let mounted = true;
    setTrainerLoading(true);
    memberRequest('/api/v1/member/trainer')
      .then(async response => { if (!response.ok) throw new Error('Assigned trainer is temporarily unavailable.'); return response.json(); })
      .then(rows => { if (mounted) setModuleData(current => ({ ...current, trainer: rows })); })
      .catch(error => { if (mounted) notify(error.message); })
      .finally(() => { if (mounted) setTrainerLoading(false); });
    return () => { mounted = false; };
  }, [liveMode]);
  useEffect(() => {
    if (!liveMode || !['My Trainer', 'Messages', 'Help & Support', 'Exercise Library', 'Nutrition & Meals'].includes(active)) return;
    let mounted = true; setModuleLoading(true);
    Promise.all([memberRequest('/api/v1/member/support-tickets'), memberRequest('/api/v1/member/exercises'), memberRequest('/api/v1/member/nutrition-items')])
      .then(async ([ticketResponse, exerciseResponse, nutritionResponse]) => { if (!ticketResponse.ok || !exerciseResponse.ok || !nutritionResponse.ok) throw new Error('Member tools are temporarily unavailable.'); return Promise.all([ticketResponse.json(), exerciseResponse.json(), nutritionResponse.json()]); })
      .then(([ticketRows, exerciseRows, nutritionRows]) => { if (mounted) setModuleData(current => ({ ...current, tickets: ticketRows, exercises: exerciseRows, nutrition: nutritionRows })); })
      .catch(error => { if (mounted) notify(error.message); })
      .finally(() => { if (mounted) setModuleLoading(false); });
    return () => { mounted = false; };
  }, [active, liveMode]);
  const notify = (text) => setToast(text);
  const update = (key, value) => setState(current => ({ ...current, [key]: value }));
  const unreadNotifications = notificationsAllowed ? notifications.filter(item => item.unread).length : 0;
  const markAllNotificationsRead = () => setNotifications(current => current.map(item => ({ ...item, unread: false })));
  const openMemberNotification = id => {
    setOpenNotification(current => current === id ? null : id);
    setNotifications(current => current.map(item => item.id === id ? { ...item, unread: false } : item));
  };
  const memberName = authMember?.name || 'Sahil Kumar';
  const hydrationLitres = liveMode ? (apiDashboard?.hydration_ml_today || 0) / 1000 : state.water;
  const saveProfile = async event => {
    event.preventDefault();
    if (!authToken) return notify('Sign in to save your member profile.');
    const body = new FormData(); body.append('blood_group', profileForm.blood_group || ''); if (profileForm.profile_photo) body.append('profile_photo', profileForm.profile_photo);
    try { const response = await memberRequest('/api/v1/member/profile', { method: 'POST', body }); const result = await response.json(); if (!response.ok) throw new Error(result.message || 'Could not save your profile.'); setAuthMember(current => ({ ...current, blood_group: result.blood_group, profile_photo_url: result.profile_photo_url || current?.profile_photo_url })); setProfileForm(current => ({ ...current, profile_photo: null })); notify('Profile details saved.'); } catch (error) { notify(error.message); }
  };
  const saveAccount = async event => {
    event.preventDefault();
    if (!authToken) return notify('Sign in to update your account.');
    const passwordChange = accountForm.new_password || accountForm.current_password || accountForm.new_password_confirmation;
    if (passwordChange && (!accountForm.current_password || !accountForm.new_password || !accountForm.new_password_confirmation)) return notify('Fill all password fields to change your password.');
    if (accountForm.new_password !== accountForm.new_password_confirmation) return notify('New passwords do not match.');
    try {
      const response = await memberRequest('/api/v1/member/account', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: accountForm.name, phone: accountForm.phone, ...(passwordChange ? { current_password: accountForm.current_password, new_password: accountForm.new_password, new_password_confirmation: accountForm.new_password_confirmation } : {}) }) });
      const result = await response.json(); if (!response.ok) throw new Error(result.message || Object.values(result.errors || {})?.[0]?.[0] || 'Could not update your account.');
      setAuthMember(current => ({ ...current, name: result.name, phone: result.phone })); setAccountForm(current => ({ ...current, current_password: '', new_password: '', new_password_confirmation: '' })); notify('Account details saved.');
    } catch (error) { notify(error.message); }
  };
  const setConsent = async (type, granted) => {
    if (authToken) {
      try {
        const response = await memberRequest('/api/v1/member/consents', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type, granted }) });
        if (!response.ok) throw new Error('The consent preference could not be saved.');
        setAuthMember(current => ({ ...current, consents: { ...current?.consents, [type]: granted } }));
        notify('Your privacy choice was saved.');
      } catch (error) { notify(error.message); }
      return;
    }
    update(`consent_${type}`, granted); notify('Saved for this local preview.');
  };
  const visibleGroups = useMemo(() => navGroups.map(group => ({ ...group, items: group.items.filter(([name]) => name.toLowerCase().includes(search.toLowerCase())) })).filter(group => group.items.length), [search]);

  const addWater = (event) => {
    event.preventDefault();
    const amount = Number(waterInput);
    if (!Number.isFinite(amount) || amount <= 0 || amount > 2) return notify('Enter an amount from 0.1 to 2 litres.');
    if (authToken) {
      memberRequest('/api/v1/member/hydration', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ millilitres: Math.round(amount * 1000) }) })
        .then(async response => { if (!response.ok) throw new Error('Could not save your water entry.'); const dashboard = await memberRequest('/api/v1/member/dashboard').then(result => result.json()); setApiDashboard(dashboard); setWaterInput(''); notify('Water logged to your daily diary.'); })
        .catch(error => notify(error.message));
      return;
    }
    update('water', Math.min(5, +(state.water + amount).toFixed(1)));
    setWaterInput('');
    notify('Water logged to your daily diary.');
  };
  const addFoodEntry = event => { event.preventDefault(); if (!foodForm.meal.trim()) return; setFoodEntries(current => [{ ...foodForm, id: Date.now(), created_at: new Date().toISOString() }, ...current].slice(0, 30)); setFoodForm({ meal: '', time: 'Breakfast', notes: '' }); notify('Meal added to your food diary.'); };

  const startWorkout = async () => {
    if (liveMode) {
      const plan = apiDashboard?.active_workout_plan;
      if (!plan) return notify('Ask your coach to assign a workout plan first.');
      try {
        const response = await memberRequest('/api/v1/member/workouts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ plan_name: plan.title }) });
        const result = await response.json(); if (!response.ok) throw new Error(result.message || 'Could not start this workout.');
        setRunningSessionId(result.id); setWorkoutElapsed(0); setWorkoutStartedAt(Date.now()); setWorkoutRunning(true);
      } catch (error) { notify(error.message); }
      return;
    }
    setWorkoutElapsed(0); setWorkoutStartedAt(Date.now()); setWorkoutRunning(true);
  };

  const finishWorkout = async () => {
    if (liveMode && runningSessionId) {
      try {
        const exercises = apiDashboard?.active_workout_plan?.exercises || [];
        const performance_log = exercises.map(item => ({ exercise: item.exercise, sets: Array.from({ length: Number(item.sets) || 1 }, () => ({ reps: Number(item.reps) || 0 })) }));
        const response = await memberRequest(`/api/v1/member/workouts/${runningSessionId}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ performance_log, duration_seconds: workoutElapsed }) });
        const result = await response.json(); if (!response.ok) throw new Error(result.message || 'Could not save your workout.');
        setApiDashboard(current => ({ ...current, workout_sessions_this_week: (current?.workout_sessions_this_week || 0) + 1 })); setRunningSessionId(null); setWorkoutRunning(false); setWorkoutStartedAt(null); notify(`Workout saved in ${formatDuration(workoutElapsed)}.`);
      } catch (error) { notify(error.message); }
      return;
    }
    setWorkoutRunning(false); setWorkoutStartedAt(null);
    update('workoutDone', true);
    const week = [...state.weekly]; week[new Date().getDay() === 0 ? 6 : new Date().getDay() - 1] = 1;
    update('weekly', week);
    notify('Workout saved to your history. Nice work.');
  };
  const formatDuration = seconds => `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;

  const submitAuth = async event => {
    event.preventDefault(); setAuthError(''); setAuthNotice('');
    if (authMode === 'register' && authRegistrationStep === 1) { setAuthRegistrationStep(2); return; }
    setAuthSubmitting(true);
    const route = authMode === 'register' ? '/api/v1/auth/register' : authMode === 'verify' ? '/api/v1/auth/verify-email' : '/api/v1/auth/login';
    const testingMode = new URLSearchParams(window.location.search).get('r') === 'testing';
    const requestRoute = authMode === 'register' && testingMode ? `${route}?r=testing` : route;
    const body = authMode === 'register' ? { ...authForm, branch_id: Number(authForm.branch_id), password_confirmation: authForm.password_confirmation } : authMode === 'verify' ? { email: authForm.email, code: authForm.code } : { login: authForm.email, password: authForm.password, device_name: 'Rightweigh member web' };
    try {
      const response = await memberRequest(requestRoute, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const result = await response.json();
      if (authMode === 'login' && testingMode && response.status === 403 && result.message === 'Verify your email before signing in.') {
        const codeResponse = await memberRequest('/api/v1/auth/verification-code?r=testing', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: authForm.email }) });
        const codeResult = await codeResponse.json();
        if (!codeResponse.ok) throw new Error(codeResult.message || 'Could not prepare the test verification code.');
        setDevelopmentOtp(codeResult.development_code || ''); setAuthNotice('Temporary test code is ready below. Email delivery is disabled for this test account.'); setAuthMode('verify'); return;
      }
      if (!response.ok) throw new Error(result.message || Object.values(result.errors || {})[0]?.[0] || 'Please check your details and try again.');
      if (authMode === 'register') { setDevelopmentOtp(result.development_code || ''); setAuthNotice(result.development_code ? testingMode ? 'Temporary test code is ready below. Email delivery is disabled for this test account.' : 'Local demo code is ready below. In production, the code is sent to your email.' : 'Account created. Check your email for the six-digit verification code.'); setAuthMode('verify'); }
      else if (authMode === 'verify') { setDevelopmentOtp(''); setAuthNotice('Email verified. You can sign in now.'); setAuthMode('login'); }
      else { localStorage.setItem(TOKEN_KEY, result.token); setAuthMember(result.member); setAuthToken(true); setAuthLoading(true); }
    } catch (error) { setAuthError(error.message || 'Could not connect to the member service. Start npm run dev:member.'); }
    finally { setAuthSubmitting(false); }
  };

  const signOut = async () => {
    if (authToken) await memberRequest('/api/v1/auth/logout', { method: 'POST' }).catch(() => {});
    localStorage.removeItem(TOKEN_KEY); setAuthToken(false); setAuthMember(null); setApiDashboard(null); setOpenDialog(''); setAuthMode('login');
  };

  const renderDashboard = () => <>
    <div className="member-welcome"><div><span className="member-kicker">{today} <i/> YOUR RIGHTWEIGH SPACE</span><h1>Good afternoon, <em>{memberName.split(' ')[0]}.</em></h1><p>Small steps add up. Here's what's moving with you today.</p></div><button className="member-checkin" onClick={() => setOpenDialog('qr')}><span className="qr-mini" aria-hidden="true"><ShieldCheck size={17}/></span><span><b>Check in at your club</b><small>Open your digital pass</small></span><ArrowRight size={17}/></button></div>
    <section className="member-membership-strip"><div className="membership-icon"><Activity size={20}/></div><div className="membership-main"><span>YOUR MEMBERSHIP <i className="active-pill">{liveMode ? (apiDashboard?.membership?.status || 'NO PLAN') : 'ACTIVE'}</i></span><strong>{liveMode ? (apiDashboard?.membership?.plan_name || 'No active plan') : 'Move More'} <small> ? {liveMode ? 'Your home club' : 'Central Club'}</small></strong></div><div className="membership-expiry"><small>{liveMode ? 'MEMBERSHIP' : 'RENEWS ON'}</small><b>{liveMode ? (apiDashboard?.membership?.expires_on || 'Not set') : '12 Jan 2027'}</b></div><div className="membership-visits"><small>THIS MONTH</small><b>{liveMode ? String(apiDashboard?.attendance_this_month || 0).padStart(2, '0') : '08'} <span>{liveMode ? 'visits' : '/ 16 visits'}</span></b></div><button aria-label="View membership" onClick={() => setActive('My Membership')}><ArrowRight size={18}/></button></section>
    <div className="member-grid member-grid-main">
      <section className="member-card workout-card"><div className="member-card-head"><div><span className="member-kicker">TODAY'S PLAN</span><h2>{liveMode ? (apiDashboard?.active_workout_plan?.title || 'No workout assigned.') : state.workoutDone ? 'Session complete.' : 'Strength foundations'}</h2></div><button className="icon-button" aria-label="More workout options"><MoreHorizontal size={20}/></button></div>{liveMode ? (apiDashboard?.active_workout_plan ? <><div className="workout-meta"><span><Dumbbell size={14}/> {apiDashboard.active_workout_plan.exercises.length} movements</span><span className="plan-tag">COACH APPROVED ? v{apiDashboard.active_workout_plan.version}</span></div><div className="exercise-list">{apiDashboard.active_workout_plan.exercises.slice(0, 4).map((item,index)=><div className="exercise-row" key={`${item.exercise_id}-${index}`}><span className="exercise-number">0{index+1}</span><span className="exercise-name"><b>{item.exercise}</b><small>{item.sets}  x  {item.reps} reps ? {item.rest_seconds}s rest</small></span><span className="exercise-state"><ArrowRight size={15}/></span></div>)}</div></> : <div className="member-empty-state"><Dumbbell size={20}/><span>Your coach has not assigned a workout plan yet.</span></div>) : <><div className="workout-meta"><span><Clock3 size={14}/> 42 min</span><span><Dumbbell size={14}/> 5 movements</span><span className="plan-tag">COACH APPROVED</span></div><div className="exercise-list">{[['Goblet squat','3  x  10','DB ? 8 kg'],['Seated row','3  x  12','MODERATE'],['Incline press','3  x  10','DB ? 6 kg']].map(([name,sets,load],index)=><div className="exercise-row" key={name}><span className="exercise-number">0{index+1}</span><span className="exercise-name"><b>{name}</b><small>{sets}</small></span><span className="exercise-load">{load}</span><span className={`exercise-state ${state.workoutDone ? 'completed' : ''}`}>{state.workoutDone ? <Check size={15}/> : <ArrowRight size={15}/>}</span></div>)}</div></>}<button className="member-primary" disabled={liveMode && !apiDashboard?.active_workout_plan} onClick={() => liveMode ? startWorkout() : state.workoutDone ? setActive('Workout History') : startWorkout()}>{liveMode ? apiDashboard?.active_workout_plan ? 'Start assigned workout' : 'Ask your coach about a plan' : state.workoutDone ? 'View session summary' : "Start today's workout"} <ArrowRight size={16}/></button></section>
      <section className="member-card consistency-card"><div className="member-card-head"><div><span className="member-kicker">YOUR ROUTINE</span><h2>Consistency, not perfection.</h2></div>{!liveMode && <span className="consistency-badge"><Flame size={14}/> 4 week streak</span>}</div><div className="consistency-body"><Ring value={liveMode ? Math.min((apiDashboard?.workout_sessions_this_week || 0) * 25, 100) : 72} label={liveMode ? 'this week' : 'monthly goal'}/>{liveMode ? <div className="member-live-stat"><b>{apiDashboard?.workout_sessions_this_week || 0} sessions</b><span>completed this week</span></div> : <div className="week-chart"><div className="week-chart-head"><b>This week</b><span>3 of 4 sessions</span></div><div className="week-bars">{state.weekly.map((done,index)=><div className="week-day" key={index}><span className={done ? 'bar-done' : index === new Date().getDay()-1 ? 'bar-today' : ''} style={{ height: done ? `${42 + index % 3 * 12}px` : '20px' }}>{done ? <Check size={12}/> : ''}</span><small>{['M','T','W','T','F','S','S'][index]}</small></div>)}</div></div>}</div><p className="muted-note"><Sparkles size={14}/> {liveMode ? 'Your recorded sessions appear here.' : "You've shown up 3 times this week. That's progress."}</p></section>
      <section className="member-card hydration-card"><div className="member-card-head"><div><span className="member-kicker">DAILY HYDRATION</span><h2>Stay topped up.</h2></div><div className="water-symbol"><Droplets size={19}/></div></div><div className="water-total"><strong>{hydrationLitres.toFixed(1)}</strong><span>/ 2.5 L<br/><small>logged today</small></span><div className="water-progress"><i style={{ width: `${Math.min(hydrationLitres / 2.5 * 100, 100)}%` }}/></div></div><form className="water-add" onSubmit={addWater}><input inputMode="decimal" aria-label="Water amount in litres" placeholder="Amount in litres" value={waterInput} onChange={e => setWaterInput(e.target.value)}/><button aria-label="Log water"><Plus size={17}/></button></form></section>
      <section className="member-card next-up-card"><div className="member-card-head"><div><span className="member-kicker">NEXT UP</span><h2>A little time for you.</h2></div><button className="text-button" onClick={() => setActive('Booking Calendar')}>See calendar <ArrowRight size={14}/></button></div>{liveMode ? <div className="member-empty-state"><CalendarDays size={18}/><span>You have no upcoming bookings.</span></div> : <><div className="booking-item"><div className="booking-date"><b>10</b><small>DEC</small></div><div><strong>Move with intention</strong><span>Group class ? Reformer studio</span></div><span className="booking-time">6:30 PM</span></div><div className="booking-item"><div className="booking-date muted-date"><b>12</b><small>DEC</small></div><div><strong>Coach check-in</strong><span>Priya Shah ? Personal training</span></div><span className="booking-time">9:00 AM</span></div></>}</section>
    </div>
    <div className="member-bottom-grid"><section className="member-card trainer-card"><div className="trainer-avatar">{(moduleData.trainer[0]?.name || 'PS').split(' ').map(part => part[0]).join('').slice(0,2)}</div><div className="trainer-content"><span className="member-kicker">YOUR COACH</span><strong>{moduleData.trainer[0]?.name || 'Priya Shah'}</strong><span>{moduleData.trainer[0]?.job_title || 'Strength & movement coach'}</span></div><button className="outline-button" onClick={() => setActive('My Trainer')}><MessageCircle size={15}/> Message</button></section><section className="member-card announcement-card"><span className="announcement-dot"/><div><span className="member-kicker">FROM CENTRAL CLUB ? 2H AGO</span><strong>Holiday timetable is here</strong><p>Plan your festive workouts. A few class times have shifted from 24 Dec.</p></div><button aria-label="Read announcement" onClick={() => setActive('Messages')}><ArrowRight size={17}/></button></section></div>
  </>;

  const handleModuleAction = () => {
    const supportMessages = {
      'My Trainer': 'I would like to contact my trainer about my plan.',
      'Exercise Library': 'I would like help choosing exercises for my plan.',
      'Group Classes': 'I would like to ask about available group classes.',
      'Booking Calendar': 'I would like help booking a class or training session.',
      Payments: 'I would like to review my payments and receipts.',
      Messages: '',
      'Nutrition & Meals': 'I would like guidance with nutrition and meals.',
      'Food Diary': 'I would like help setting up my food diary.',
      'My Progress': 'I would like to discuss my progress with the team.',
    };
    if (active === 'Nutrition & Meals') {
      const items = moduleData.nutrition || [];
      const totals = items.reduce((sum, item) => ({ calories: sum.calories + Number(item.calories || 0), protein: sum.protein + Number(item.protein_g || 0), carbs: sum.carbs + Number(item.carbs_g || 0), fat: sum.fat + Number(item.fat_g || 0) }), { calories: 0, protein: 0, carbs: 0, fat: 0 });
      return <section className="module-view"><span className="member-kicker">RIGHTWEIGH MEMBER PORTAL / NUTRITION & MEALS</span><h1>A plan that fits your day.</h1><p className="module-intro">Coach-published meals with calories, protein and macros in one place.</p><div className="nutrition-summary"><article><span>Calories</span><strong>{totals.calories}</strong><small>kcal</small></article><article><span>Protein</span><strong>{totals.protein.toFixed(1)}g</strong><small>daily plan total</small></article><article><span>Carbs</span><strong>{totals.carbs.toFixed(1)}g</strong><small>daily plan total</small></article><article><span>Fat</span><strong>{totals.fat.toFixed(1)}g</strong><small>daily plan total</small></article></div><div className="nutrition-library-grid">{items.length ? items.map(item => <article className="member-card nutrition-item-card" key={item.id}><div className="nutrition-item-head"><span className="module-icon"><Apple size={19}/></span><span>{item.category}</span></div><h2>{item.name}</h2><p>{item.notes || 'Coach-approved meal guidance.'}</p><div className="nutrition-macros"><b>{item.calories} kcal</b><span>P {item.protein_g}g</span><span>C {item.carbs_g}g</span><span>F {item.fat_g}g</span></div></article>) : <div className="member-card module-card"><span className="module-icon"><Apple size={22}/></span><h2>Your diet plan is being prepared</h2><p>Your trainer will publish meals, timing and macro targets here.</p><button className="member-primary" onClick={() => { setActive('My Trainer'); notify('Ask your trainer to publish a nutrition plan.'); }}>Message trainer <ArrowRight size={16}/></button></div>}</div></section>;
    }    if (active === 'Hydration') { document.querySelector('.water-add input')?.focus(); notify("Log today's water from the dashboard."); return; }
    if (active === 'My Workout') { startWorkout(); return; }
    if (active === 'Workout History') { setActive('Dashboard'); notify('Your latest workout history is available on the dashboard.'); return; }
    if (active === 'Digital Card') { setOpenDialog('qr'); return; }
    if (active === 'Help & Support' || Object.prototype.hasOwnProperty.call(supportMessages, active)) { setMessage(supportMessages[active] || ''); setOpenDialog('support'); return; }
    setActive('Dashboard');
  };

  const sendTrainerMessage = async event => {
    event.preventDefault();
    if (!message.trim() || !authToken) return;
    try {
      const body = new FormData();
      body.append('subject', 'Message to trainer');
      body.append('description', message.trim());
      const response = await memberRequest('/api/v1/member/support-tickets', { method: 'POST', body });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'Could not send your message.');
      setModuleData(current => ({ ...current, tickets: [{ id: result.id, subject: 'Message to trainer', description: message.trim(), status: 'open', created_at: new Date().toISOString() }, ...current.tickets] }));
      setMessage('');
      notify('Message sent to your trainer.');
    } catch (error) { notify(error.message); }
  };

  const renderTrainerExperience = () => {
    const trainer = moduleData.trainer[0];
    const workout = apiDashboard?.active_workout_plan;
    return <div className="trainer-experience">
      <div className="trainer-profile-hero"><div className="trainer-avatar-large">{(trainer?.name || 'TR').split(' ').map(part => part[0]).join('').slice(0, 2)}</div><div><span className="member-kicker">YOUR ASSIGNED TRAINER</span><h2>{trainer?.name || (trainerLoading ? 'Loading assigned trainer…' : 'Trainer not assigned')}</h2><p>{trainer?.job_title || 'Fitness coach'} {trainer?.specialization ? `· ${trainer.specialization}` : ''}</p><small>{trainer?.email || (trainerLoading ? 'Loading trainer contact…' : 'Trainer contact is not available yet')} {trainer?.phone ? `· ${trainer.phone}` : ''}</small></div><span className="trainer-availability">{trainer?.availability_status || (trainerLoading ? 'Loading' : 'Available')}</span></div>
      <div className="trainer-experience-grid"><section className="trainer-chat-card"><header><div><span className="member-kicker">PRIVATE CHAT</span><h3>Talk to your trainer</h3></div><MessageCircle size={20}/></header><div className="trainer-chat-thread">{moduleData.tickets.length ? moduleData.tickets.slice(0, 12).map(ticket => <div key={ticket.id}><div className="chat-bubble member-bubble"><p>{ticket.description}</p><small>{ticket.created_at ? new Date(ticket.created_at).toLocaleString() : 'Just now'}</small></div>{ticket.trainer_reply && <div className="chat-bubble trainer-bubble"><p>{ticket.trainer_reply}</p><small>{ticket.trainer_replied_at ? new Date(ticket.trainer_replied_at).toLocaleString() : 'Trainer reply'}</small></div>}</div>) : <div className="chat-empty"><MessageCircle size={24}/><span>Start a conversation about your plan, form or progress.</span></div>}</div><form className="trainer-chat-composer" onSubmit={sendTrainerMessage}><input value={message} onChange={e => setMessage(e.target.value)} placeholder="Write a message to your trainer..." aria-label="Message to trainer"/><button className="member-primary" disabled={!message.trim()}>Send <ArrowRight size={15}/></button></form></section><section className="trainer-workout-summary"><header><div><span className="member-kicker">ASSIGNED PLAN</span><h3>{workout?.title || 'No workout assigned yet'}</h3></div><Dumbbell size={20}/></header>{workout ? <><p>{workout.description || 'Your coach-approved plan, organised by training day.'}</p><div className="assigned-plan-days">{(workout.schedule || []).map(day => <span key={day}>{day.slice(0, 3)}</span>)}</div><div className="assigned-plan-list">{(workout.exercises || []).map((item, index) => <div key={`${item.exercise_id}-${index}`}><b>{item.exercise || 'Movement'}</b><small>{item.day || 'Training day'} · {item.sets} sets × {item.reps} reps · {item.rest_seconds}s rest</small></div>)}</div><button className="member-primary" onClick={() => setActive('My Workout')}>Open workout plan <ArrowRight size={15}/></button></> : <p>Your trainer has not assigned a plan yet.</p>}</section></div>
    </div>;
  };

  const integrationNotice = label => <div className="integration-notice"><span><LockKeyhole size={16}/><b>{label} is UI-only</b></span><small>Integration pending. No external service is connected and no real result is generated.</small></div>;

  const renderAiCoach = () => <section className="module-view"><span className="member-kicker">RIGHTWEIGH MEMBER PORTAL / AI COACH</span><h1>Guidance that stays grounded.</h1><p className="module-intro">Ask educational fitness questions using your approved plan context.</p>{integrationNotice('AI Coach')}<div className="ai-coach-layout"><aside className="member-card ai-history"><header><span className="member-kicker">CONVERSATIONS</span><button className="outline-button">+ New chat</button></header><button className="ai-history-item active"><Bot size={17}/><span><b>Getting started safely</b><small>Today · Demo conversation</small></span></button><button className="ai-history-item"><MessageCircle size={17}/><span><b>Plan and recovery</b><small>Previous session</small></span></button></aside><section className="member-card ai-chat"><header><div><span className="member-kicker">RIGHTWEIGH AI / DEMO</span><h2>Fitness coach</h2></div><span className="status-chip pending"><i/> Not connected</span></header><div className="ai-safety-banner"><ShieldCheck size={18}/><span><b>Safety first</b><small>Educational guidance only. No diagnosis, treatment or automatic plan changes.</small></span></div><div className="ai-messages"><div className="ai-message assistant"><Bot size={16}/><p>Hi {memberName.split(' ')[0]}. What would you like help understanding today?</p></div><div className="ai-message member"><p>How should I approach my next workout?</p></div><div className="ai-message assistant muted"><Bot size={16}/><p>Connect the approved AI service to receive a personalized answer. Your trainer can review any question before it affects your plan.</p></div></div><div className="ai-suggestions">{['How do I warm up?', 'Help me understand rest days', 'What should I ask my trainer?'].map(q => <button key={q} onClick={() => notify('AI service is not connected yet.')}>{q}</button>)}</div><form className="ai-composer" onSubmit={e => { e.preventDefault(); notify('AI service is not connected yet.'); }}><input placeholder="Ask a safe fitness question..." aria-label="Ask AI coach"/><button className="member-primary" type="submit"><Send size={16}/> Send</button></form><button className="trainer-review-link" onClick={() => { setActive('My Trainer'); notify('Open your trainer chat to request a review.'); }}>Ask trainer to review this <ArrowRight size={15}/></button></section></div></section>;

  const renderPayments = () => <section className="module-view"><span className="member-kicker">RIGHTWEIGH MEMBER PORTAL / MEMBERSHIP / PAYMENT</span><h1>Payment, clearly shown.</h1><p className="module-intro">Review a membership order without processing a real payment.</p>{integrationNotice('Payment gateway')}<div className="payment-layout"><section className="member-card payment-checkout"><header><span className="member-kicker">CHECKOUT PREVIEW</span><span className="status-chip pending"><i/> Demo only</span></header><h2>Move More membership</h2><div className="payment-line"><span>30-day access</span><b>INR 1,499</b></div><div className="payment-line"><span>Taxes</span><b>Pending configuration</b></div><div className="payment-total"><span>Total due</span><strong>INR 1,499</strong></div><div className="payment-methods"><b>Choose a payment method</b><label><input type="radio" name="method" defaultChecked/> UPI <small>Demo selection</small></label><label><input type="radio" name="method"/> Card</label><label><input type="radio" name="method"/> Net banking</label></div><button className="member-primary" onClick={() => notify('Real payments are disabled until a verified gateway is configured.')}>Continue to secure gateway <ArrowRight size={16}/></button></section><section className="member-card payment-status"><header><span className="member-kicker">STATE PREVIEWS</span><Receipt size={20}/></header>{[['Pending','Waiting for gateway confirmation','pending'],['Successful','Would activate after verified webhook','success'],['Failed','Would leave membership unchanged','error']].map(([name,copy,kind])=><article key={name} className={`payment-state ${kind}`}><span><i/>{name}</span><small>{copy}</small></article>)}</section></div><section className="member-card transaction-table"><header><div><span className="member-kicker">TRANSACTION HISTORY</span><h2>Your payments</h2></div><button className="outline-button">Filter</button></header><div className="table-empty"><Receipt size={22}/><b>No live transactions</b><span>Invoices and receipts will appear after the payment service is connected.</span></div></section></section>;

  const renderPose = () => <section className="module-view"><span className="member-kicker">RIGHTWEIGH MEMBER PORTAL / WORKOUT / POSE TRACKING</span><h1>Train with clear form cues.</h1><p className="module-intro">A camera-ready workspace for a future pose analysis pilot.</p>{integrationNotice('Pose tracking')}<div className="pose-layout"><section className="member-card pose-preview"><div className="camera-placeholder"><Camera size={38}/><b>Camera preview unavailable</b><span>Camera access is disabled in this build.</span></div><div className="pose-controls"><label>Exercise<select><option>Goblet squat</option><option>Push-up</option><option>Lat pulldown</option></select></label><div><button className="outline-button" onClick={() => notify('Camera permission is not requested in this UI-only preview.')}>Start session</button><button className="outline-button" disabled>Stop session</button></div></div></section><section className="member-card pose-feedback"><header><span className="member-kicker">SESSION FEEDBACK</span><span className="status-chip pending"><i/> Waiting</span></header><div className="pose-metrics"><article><span>Repetitions</span><strong>—</strong></article><article><span>Posture</span><strong>—</strong></article><article><span>Session time</span><strong>00:00</strong></article></div><div className="pose-summary"><Sparkles size={19}/><p>Connect an approved pose provider to receive posture feedback. No accuracy score is fabricated here.</p></div><div className="privacy-note"><ShieldCheck size={16}/> Camera data stays off until explicit consent and provider approval.</div></section></div></section>;

  const renderConnectedDevices = () => <section className="module-view"><span className="member-kicker">RIGHTWEIGH MEMBER PORTAL / PROFILE / CONNECTED DEVICES</span><h1>Your data, your choice.</h1><p className="module-intro">Review supported health connections and sharing consent.</p>{integrationNotice('Wearable connections')}<div className="device-grid">{[['Apple Health','HealthKit','Apple devices',Apple],['Health Connect','Android','Android devices',Activity],['Fitness devices','Approved providers','Device integrations',Watch]].map(([name,kind,copy,Icon])=><article className="member-card device-card" key={name}><span className="module-icon"><Icon size={20}/></span><span className="status-chip pending"><i/> Not connected</span><h2>{name}</h2><small>{kind}</small><p>{copy}. No connection is simulated.</p><button className="outline-button" onClick={() => notify('Device connection is unavailable until an approved provider is configured.')}>Connect device</button></article>)}</div><section className="member-card device-consent"><label className="setting-row"><span><b>Share activity data</b><small>Allow approved providers to share steps and workouts with your club team.</small></span><input type="checkbox" onChange={() => notify('Consent is saved only after a provider is configured.')}/></label><div className="device-sync"><Wifi size={17}/><span><b>Last synchronization</b><small>Not available · no provider connected</small></span></div></section></section>;

  const renderModule = () => {
    if (active === 'Dashboard') return renderDashboard();
    if (active === 'AI Coach') return renderAiCoach();
    if (active === 'Payments') return renderPayments();
    if (active === 'Pose Tracking') return renderPose();
    if (active === 'Connected Devices') return renderConnectedDevices();
    if (['My Membership', 'Explore Membership Plans', 'Attendance'].includes(active)) {
      const title = active === 'My Membership' ? 'Your membership, at a glance.' : active === 'Explore Membership Plans' ? 'Choose how you want to move.' : 'Your club visits.';
      const intro = active === 'Attendance' ? 'Only visits recorded against your member account appear here.' : 'Plan terms and membership records come from your home club account.';
      const rows = active === 'My Membership' ? memberRecords.memberships : active === 'Explore Membership Plans' ? memberRecords.plans : memberRecords.attendance;
      const preview = !liveMode && active === 'My Membership' ? [{ plan_name: 'Move More ? Local preview', status: 'active', starts_on: '2026-11-24', expires_on: '2027-01-08', price_paise: 149900, currency: 'INR', validity_days: 30, visit_limit: 16, personal_training_credits: 0 }] : [];
      return <section className="module-view"><span className="member-kicker">RIGHTWEIGH MEMBER PORTAL / {active.toUpperCase()}</span><h1>{title}</h1><p className="module-intro">{intro}</p>{recordsLoading ? <div className="member-card module-card"><p>Loading your club records </p></div> : rows.length || preview.length ? <div className="member-record-list">{(rows.length ? rows : preview).map((item, index) => <article className="member-card member-record-card" key={item.id || `${active}-${index}`}><div className="member-record-top"><span className="member-kicker">{active === 'Attendance' ? 'CLUB VISIT' : active === 'Explore Membership Plans' ? 'AVAILABLE PLAN' : 'MEMBERSHIP RECORD'}</span>{item.status && <i className={`active-pill ${item.status !== 'active' ? 'status-muted' : ''}`}>{item.status.replaceAll('_', ' ')}</i>}</div><h2>{item.plan_name || item.name || item.result?.replaceAll('_', ' ')}</h2>{active === 'Attendance' ? <p>{new Date(item.checked_in_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })} ? {item.source?.replaceAll('_', ' ')}</p> : <><p>{item.description || `${item.validity_days || '-'} day plan ? ${item.visit_limit ? `${item.visit_limit} visits` : 'Flexible visits'} ? ${item.personal_training_credits || 0} coaching credits`}</p><div className="member-record-meta">{item.starts_on && <span>Started <b>{item.starts_on}</b></span>}{item.expires_on && <span>Valid through <b>{item.expires_on}</b></span>}{item.price_paise != null && <span>Plan price <b>{new Intl.NumberFormat('en-IN', { style: 'currency', currency: item.currency || 'INR', maximumFractionDigits: 0 }).format(item.price_paise / 100)}</b></span>}</div>{active === 'Explore Membership Plans' && <small className="module-intro">Online purchase is unavailable until the verified payment service is configured. Contact your club to enroll.</small>}</>}</article>)}</div> : <div className="member-card module-card"><span className="module-icon"><Activity size={22}/></span><h2>{active === 'Attendance' ? 'No visits recorded yet' : active === 'My Membership' ? 'No membership on this account' : 'No plans available right now'}</h2><p>{active === 'Attendance' ? 'Your check-in history will appear after a club visit is recorded.' : active === 'My Membership' ? 'Ask your home club about available options.' : 'Your home club has not published any plans yet.'}</p></div>}</section>;
    }
    if (active === 'My Workout') {
      const plan = apiDashboard?.active_workout_plan;
      return <section className="module-view"><span className="member-kicker">RIGHTWEIGH MEMBER PORTAL / MY WORKOUT</span><h1>Move at your pace.</h1><p className="module-intro">Your coach-approved plan, with every movement ready to start.</p>{plan ? <div className="member-workout-plan"><header><div><span className="member-kicker">COACH APPROVED PLAN</span><h2>{plan.title}</h2><p>{plan.description || 'Follow the movements in order and record each session.'}</p></div><span className="plan-tag">{plan.exercises.length} movements</span></header><div className="member-plan-schedule">{(plan.schedule || []).map(day => <span key={day}>{day}</span>)}</div><div className="member-plan-exercises">{plan.exercises.map((item, index) => <article key={`${item.exercise_id}-${index}`}><span className="exercise-number">{String(index + 1).padStart(2, '0')}</span><div><h3>{item.exercise}</h3><small>{item.day || 'Training day'} · {item.sets} sets × {item.reps} reps · {item.rest_seconds}s rest</small></div><ArrowRight size={16}/></article>)}</div><button className="member-primary" onClick={startWorkout}>Start assigned workout <ArrowRight size={16}/></button></div> : <div className="member-card module-card"><span className="module-icon"><Dumbbell size={22}/></span><h2>No workout assigned yet</h2><p>Your trainer has not assigned a plan. Send a message to request your first session.</p><button className="member-primary" onClick={() => { setActive('My Trainer'); notify('Open your trainer chat to request a workout plan.'); }}>Talk to your trainer <ArrowRight size={16}/></button></div>}</section>;
    }
    if (active === 'My Progress') {
      const assessment = apiDashboard?.latest_assessment;
      const answers = assessment?.answers || {};
      const sessions = apiDashboard?.workout_sessions_this_week || 0;
      return <section className="module-view"><span className="member-kicker">RIGHTWEIGH MEMBER PORTAL / MY PROGRESS</span><h1>Progress is personal.</h1><p className="module-intro">Your completed sessions and trainer review, together in one place.</p><div className="progress-dashboard"><article><span>Sessions this week</span><strong>{sessions}</strong><small>Completed workouts</small></article><article><span>Training days</span><strong>{answers.days_per_week || '—'}</strong><small>Coach plan target</small></article><article><span>Plan status</span><strong>{apiDashboard?.active_workout_plan ? 'Active' : 'Pending'}</strong><small>{apiDashboard?.active_workout_plan ? 'Coach approved plan' : 'Waiting for trainer'}</small></article></div><div className="member-card progress-review-card"><header><div><span className="member-kicker">TRAINER REVIEW</span><h2>{assessment ? `Reviewed by ${assessment.trainer_name}` : 'Trainer assessment pending'}</h2></div><Activity size={20}/></header>{assessment ? <div className="progress-review-grid"><div><b>Goal</b><span>{answers.goal || 'Not provided'}</span></div><div><b>Experience</b><span>{answers.experience || 'Not provided'}</span></div><div><b>Equipment</b><span>{answers.equipment || 'Not provided'}</span></div><div><b>Limitations</b><span>{answers.limitations || 'None shared'}</span></div></div> : <p>Your trainer will complete this review from the Trainer Space before updating your plan.</p>}</div></section>;
    }
    if (active === 'Food Diary') {
      return <section className="module-view"><span className="member-kicker">RIGHTWEIGH MEMBER PORTAL / FOOD DIARY</span><h1>Notice what works for you.</h1><p className="module-intro">Keep a private record of meals and how you feel.</p><div className="food-diary-layout"><form className="member-card food-entry-form" onSubmit={addFoodEntry}><span className="member-kicker">ADD TODAY'S ENTRY</span><h2>What did you eat?</h2><label>Meal or drink<input value={foodForm.meal} onChange={e => setFoodForm({ ...foodForm, meal: e.target.value })} placeholder="e.g. Oats with fruit" required/></label><label>Meal type<select value={foodForm.time} onChange={e => setFoodForm({ ...foodForm, time: e.target.value })}><option>Breakfast</option><option>Lunch</option><option>Dinner</option><option>Snack</option><option>Supplement</option></select></label><label>Notes<textarea value={foodForm.notes} onChange={e => setFoodForm({ ...foodForm, notes: e.target.value })} placeholder="Energy, hunger, or anything to remember..."/></label><button className="member-primary">Save diary entry <ArrowRight size={16}/></button></form><section className="member-card food-entry-list"><header><div><span className="member-kicker">YOUR ENTRIES</span><h2>Food diary</h2></div><FileText size={20}/></header>{foodEntries.length ? foodEntries.map(entry => <article key={entry.id}><div><b>{entry.meal}</b><small>{entry.time} · {new Date(entry.created_at).toLocaleDateString('en-IN')}</small></div>{entry.notes && <p>{entry.notes}</p>}</article>) : <div className="member-empty-state"><Apple size={20}/><span>Your meal entries will appear here.</span></div>}</section></div></section>;
    }
    if (active === 'Exercise Library') {
      const allExercises = moduleData.exercises || [];
      const groups = ['All', ...new Set(allExercises.map(item => item.muscle_group))];
      const exercises = allExercises.filter(item => (exerciseFilter === 'All' || item.muscle_group === exerciseFilter) && `${item.name} ${item.muscle_group} ${item.equipment}`.toLowerCase().includes(exerciseQuery.toLowerCase()));
      return <section className="module-view"><span className="member-kicker">RIGHTWEIGH MEMBER PORTAL / EXERCISE LIBRARY</span><h1>Find your movement.</h1><p className="module-intro">Browse coach-approved movements with equipment and form guidance.</p><div className="exercise-library-toolbar"><input value={exerciseQuery} onChange={e => setExerciseQuery(e.target.value)} placeholder="Search exercises, muscle or equipment" aria-label="Search exercises"/><div>{groups.map(group => <button key={group} className={exerciseFilter === group ? 'active' : ''} onClick={() => setExerciseFilter(group)}>{group}</button>)}</div></div><div className="exercise-library-grid">{exercises.length ? exercises.map(item => <article className="member-card exercise-library-card" key={item.id}><div className="module-icon"><Dumbbell size={20}/></div><h2>{item.name}</h2><div className="exercise-library-meta"><span>{item.muscle_group}</span><span>{item.equipment}</span><span>{item.difficulty}</span></div><p>{item.instructions || 'Use controlled form and follow your trainer’s cues.'}</p>{item.video_url && <a className="exercise-video-link" href={item.video_url} target="_blank" rel="noreferrer">Watch demo video <ArrowRight size={14}/></a>}</article>) : <div className="member-card module-card"><span className="module-icon"><Activity size={22}/></span><h2>{allExercises.length ? 'No matching exercises' : 'Exercise library is loading'}</h2><p>{allExercises.length ? 'Try another muscle group or search term.' : 'Published exercises from your club will appear here.'}</p></div>}</div></section>;
    }
    if (active === 'Nutrition & Meals') {
      const items = moduleData.nutrition || [];
      const totals = items.reduce((sum, item) => ({ calories: sum.calories + Number(item.calories || 0), protein: sum.protein + Number(item.protein_g || 0), carbs: sum.carbs + Number(item.carbs_g || 0), fat: sum.fat + Number(item.fat_g || 0) }), { calories: 0, protein: 0, carbs: 0, fat: 0 });
      return <section className="module-view"><span className="member-kicker">RIGHTWEIGH MEMBER PORTAL / NUTRITION & MEALS</span><h1>A plan that fits your day.</h1><p className="module-intro">Coach-published meals with calories, protein and macros in one place.</p><div className="nutrition-summary"><article><span>Calories</span><strong>{totals.calories}</strong><small>kcal</small></article><article><span>Protein</span><strong>{totals.protein.toFixed(1)}g</strong><small>daily plan total</small></article><article><span>Carbs</span><strong>{totals.carbs.toFixed(1)}g</strong><small>daily plan total</small></article><article><span>Fat</span><strong>{totals.fat.toFixed(1)}g</strong><small>daily plan total</small></article></div><div className="nutrition-library-grid">{items.length ? items.map(item => <article className="member-card nutrition-item-card" key={item.id}><div className="nutrition-item-head"><span className="module-icon"><Apple size={19}/></span><span>{item.category}</span></div><h2>{item.name}</h2><p>{item.notes || 'Coach-approved meal guidance.'}</p><div className="nutrition-macros"><b>{item.calories} kcal</b><span>P {item.protein_g}g</span><span>C {item.carbs_g}g</span><span>F {item.fat_g}g</span></div></article>) : <div className="member-card module-card"><span className="module-icon"><Apple size={22}/></span><h2>Your diet plan is being prepared</h2><p>Your trainer will publish meals, timing and macro targets here.</p><button className="member-primary" onClick={() => { setActive('My Trainer'); notify('Ask your trainer to publish a nutrition plan.'); }}>Message trainer <ArrowRight size={16}/></button></div>}</div></section>;
    }    if (active === 'Hydration') {
      const percentage = Math.min(hydrationLitres / 2.5 * 100, 100);
      return <section className="module-view"><span className="member-kicker">RIGHTWEIGH MEMBER PORTAL / HYDRATION</span><h1>One glass at a time.</h1><p className="module-intro">Track your daily water and keep your energy moving.</p><div className="hydration-module"><section className="member-card hydration-module-card"><span className="module-icon"><Droplets size={22}/></span><h2>Today's hydration</h2><div className="hydration-big-total"><strong>{hydrationLitres.toFixed(1)}</strong><span>/ 2.5 L<br/><small>logged today</small></span></div><div className="water-progress"><i style={{ width: `${percentage}%` }}/></div><form className="water-add" onSubmit={addWater}><input inputMode="decimal" aria-label="Amount in litres" placeholder="Amount in litres" value={waterInput} onChange={e => setWaterInput(e.target.value)}/><button aria-label="Log water"><Plus size={17}/></button></form></section><section className="member-card hydration-tips"><span className="member-kicker">DAILY ROUTINE</span><h2>Stay topped up.</h2><ul><li>Start with a glass after waking up.</li><li>Keep water nearby during training.</li><li>Log each serving to track your 2.5 L goal.</li></ul></section></div></section>;
    }    const moduleDescriptions = {
      'My Workout': 'Your coach-approved plan is ready when you are. Start a session from here and keep your routine moving.',
      'Exercise Library': 'Browse movement guidance and ask the team for an exercise alternative that fits your goals.',
      'Workout History': 'Your completed sessions and coaching notes will appear here as they are recorded.',
      'Nutrition & Meals': 'Ask the Rightweigh team for meal guidance that fits your routine and membership goals.',
      'Food Diary': 'Keep your food notes private and ask for help setting up a simple routine.',
      'Hydration': 'Use the dashboard water tracker to log today?s glasses and keep your streak moving.',
      'My Progress': 'Share a milestone or question with the team and keep your progress review in one place.',
      'My Trainer': 'Your trainer can help with your plan, technique, and next steps.',
      'Group Classes': 'Ask the club team for the latest class timetable and suitable sessions.',
      'Booking Calendar': 'Send a booking request and the club team will help confirm your next session.',
      'Digital Card': 'Open a short-lived check-in pass for your next club visit.',
      Payments: 'Ask for a payment summary, receipt, or help with your membership billing.',
      Messages: 'Start a conversation with the club team or your coach.',
      'Help & Support': 'Send a question to the Central Club team and we?ll help with the next step.',
    };
    const copy = {
      'My Workout': ['Move at your pace.', 'Your coach-approved plan and workout history, together.'],
      'Exercise Library': ['Find your movement.', 'Explore guided exercise instructions and approved alternatives.'],
      'Workout History': ["Look how far you've come.", 'Completed sessions and personal training notes.'],
      'Nutrition & Meals': ['A little fuel goes a long way.', 'Your meal plan and nutrition notes from your coach.'],
      'Food Diary': ['Notice what works for you.', 'Keep a private record of meals and how you feel.'],
      'Hydration': ['One glass at a time.', 'Your hydration log is saved to your member profile.'],
      'My Progress': ['Progress is personal.', 'Track the milestones that matter to you.'],
      'My Trainer': ['Your people, your progress.', 'Meet your coach and keep your training conversations close.'],
      'Group Classes': ['Find your kind of movement.', 'Explore upcoming classes at your home club.'],
      'Booking Calendar': ['Make time for you.', 'Your upcoming sessions and class bookings.'],
      Attendance: ['Every visit counts.', 'Your club check-ins and visit history.'],
      'My Membership': ['Your membership, your way.', 'Review your plan, visit allowance, and membership requests.'],
      'Digital Card': ['Your club pass.', 'A short-lived check-in token is generated when connected to the member API.'],
      Payments: ['Clear and in one place.', 'Review verified payments, invoices, and receipts.'],
      Messages: ['Stay connected.', 'Messages from your club team and coach.'],
      'Help & Support': ["We're here to help.", 'Send a question to the Central Club team.'],
      'Profile & Settings': ['Your details, in your hands.', 'Manage account settings and privacy choices.'],
    }[active] || ['Your Rightweigh space.', 'Member services for your next step.'];
    return <section className="module-view"><span className="member-kicker">RIGHTWEIGH MEMBER PORTAL / {active.toUpperCase()}</span><h1>{copy[0]}</h1><p className="module-intro">{copy[1]}</p>{active === 'My Trainer' ? renderTrainerExperience() : <div className="member-card module-card"><span className="module-icon"><Activity size={22}/></span><h2>{active === 'Profile & Settings' ? 'Account preferences' : `Your ${active.toLowerCase()}`}</h2><p>{active === 'Profile & Settings' ? 'Your contact details, password, notification preferences, and separate consent settings are managed here.' : active === 'My Trainer' ? (moduleLoading ? 'Loading your assigned trainer...' : moduleData.trainer[0] ? `${moduleData.trainer[0].name} ... ${moduleData.trainer[0].job_title || 'Fitness coach'} ... ${moduleData.trainer[0].specialization || 'Strength & movement'}` : 'No trainer is assigned yet. Use the button to request one.') : active === 'Messages' || active === 'Help & Support' ? (moduleData.tickets.length ? `${moduleData.tickets.length} support request${moduleData.tickets.length === 1 ? '' : 's'} in your inbox.` : 'No conversations yet. Send a message to the club team.') : moduleDescriptions[active] || 'Your member tools and club services are available here.'}</p>{active === 'Profile & Settings' ? <><label className="setting-row"><span><b>Dark appearance</b><small>Use a low-light member dashboard</small></span><input type="checkbox" checked={state.theme === 'dark'} onChange={e => update('theme', e.target.checked ? 'dark' : 'light')}/></label><label className="setting-row"><span><b>Club notifications</b><small>Keep member updates available in the notification panel</small></span><input type="checkbox" checked={notificationsAllowed} onChange={e => { setNotificationsAllowed(e.target.checked); localStorage.setItem('rightweigh-member-notification-setting', e.target.checked ? 'on' : 'off'); }}/></label>{[['health','Fitness assessment information'],['ai','AI-assisted training suggestions'],['progress_photo','Progress photo storage']].map(([type,label])=><label className="setting-row" key={type}><span><b>{label}</b><small>Optional ? can be changed at any time</small></span><input type="checkbox" checked={liveMode ? Boolean(authMember?.consents?.[type]) : Boolean(state[`consent_${type}`])} onChange={e => setConsent(type, e.target.checked)}/></label>)}<form className="member-profile-form" onSubmit={saveAccount}><div className="profile-section-title">Profile details</div><label><span><b>Full name</b><small>Shown across your member space</small></span><input value={accountForm.name} onChange={e => setAccountForm({ ...accountForm, name: e.target.value })} required minLength={2}/></label><label><span><b>Email address</b><small>Email is managed securely by Rightweigh</small></span><input value={authMember?.email || ""} readOnly/></label><label><span><b>Mobile number</b><small>Used for club contact</small></span><input type="tel" value={accountForm.phone} onChange={e => setAccountForm({ ...accountForm, phone: e.target.value })}/></label><div className="profile-section-title">Change password</div><label><span><b>Current password</b><small>Required only when changing password</small></span><input type="password" autoComplete="current-password" value={accountForm.current_password} onChange={e => setAccountForm({ ...accountForm, current_password: e.target.value })}/></label><label><span><b>New password</b><small>At least 10 characters</small></span><input type="password" autoComplete="new-password" minLength={10} value={accountForm.new_password} onChange={e => setAccountForm({ ...accountForm, new_password: e.target.value })}/></label><label><span><b>Confirm new password</b></span><input type="password" autoComplete="new-password" value={accountForm.new_password_confirmation} onChange={e => setAccountForm({ ...accountForm, new_password_confirmation: e.target.value })}/></label><button className="member-primary">Save account details <ArrowRight size={16}/></button></form><form className="member-profile-form" onSubmit={saveProfile}><div className="profile-section-title">Health profile</div><label><span><b>Blood group</b><small>Visible to your authorised club team</small></span><select value={profileForm.blood_group} onChange={e => setProfileForm({ ...profileForm, blood_group: e.target.value })}><option value="">Not provided</option>{['A+','A-','B+','B-','AB+','AB-','O+','O-'].map(group => <option key={group} value={group}>{group}</option>)}</select></label><label><span><b>Profile picture</b><small>JPG, PNG or WEBP  </small></span><input type="file" accept="image/png,image/jpeg,image/webp" onChange={e => setProfileForm({ ...profileForm, profile_photo: e.target.files?.[0] || null })}/></label><button className="member-primary">Save health profile <ArrowRight size={16}/></button></form></> : <button className="member-primary" onClick={handleModuleAction}>{active === 'Digital Card' ? 'Open check-in pass' : active.includes('Workout') ? 'Start workout' : active === 'Hydration' ? 'Log hydration' : active === 'Help & Support' || active === 'Messages' ? 'Contact support' : 'Request help'} <ArrowRight size={16}/></button>}</div>}</section>;
  };

  const authField = (key, value) => setAuthForm(current => ({ ...current, [key]: value }));
  const renderAuth = () => <div className="member-auth-screen"><div className="auth-decoration auth-decoration-one"/><div className="auth-decoration auth-decoration-two"/><div className="auth-orbit auth-orbit-one"/><div className="auth-orbit auth-orbit-two"/><div className={`auth-layout ${authMode === 'register' || authMode === 'verify' ? 'auth-registration' : ''}`}><section className="auth-story"><a className="auth-logo" href="/"><img src="/rightweigh-logo.png" alt="Rightweigh  , Transform"/></a><span className="member-kicker"><i/> YOUR SPACE TO MOVE</span><h1>Progress<br/>looks good<br/><em>on you.</em></h1><p>One place for your training, club visits and the small wins along the way.</p><div className="auth-story-footer"><span><ShieldCheck size={15}/> Your member information stays private</span><span>MOVE ? LIFT ? TRANSFORM</span></div><div className="auth-motion-stage" aria-hidden="true"><div className="motion-ring motion-ring-a"/><div className="motion-ring motion-ring-b"/><div className="motion-ring motion-ring-c"/><div className="motion-core"><span>RW</span><i/></div><small className="motion-label motion-label-top">MOVE WITH PURPOSE</small><small className="motion-label motion-label-bottom">01 / SHOW UP</small></div></section><section className="auth-panel"><div className="auth-panel-depth" aria-hidden="true"/><div className="auth-panel-head"><span className="member-kicker">RIGHTWEIGH MEMBER SPACE</span><h2>{authMode === 'register' ? authRegistrationStep === 1 ? 'Your details.' : 'Set up your account.' : authMode === 'verify' ? 'Check your inbox.' : 'Good to see you.'}</h2><p>{authMode === 'register' ? authRegistrationStep === 1 ? 'Start with your contact details and home club.' : 'Choose a password and review your preferences.' : authMode === 'verify' ? 'Enter the six-digit code sent to your email address.' : 'Sign in and pick up where you left off.'}</p>{authMode === 'register' && <div className="auth-step-indicator"><span className={authRegistrationStep === 1 ? 'is-current' : 'is-done'}>01 <b>Your details</b></span><i/><span className={authRegistrationStep === 2 ? 'is-current' : ''}>02 <b>Account setup</b></span></div>}</div><form className="member-auth-form" onSubmit={submitAuth}>
    {authMode === 'register' && authRegistrationStep === 1 && <><label>Full name<input autoComplete="name" value={authForm.name} onChange={e => authField('name', e.target.value)} required minLength={2}/></label><div className="auth-two-fields"><label>Email address<input type="email" autoComplete="email" value={authForm.email} onChange={e => authField('email', e.target.value)} required/></label><label>Mobile number<input type="tel" autoComplete="tel" value={authForm.phone} onChange={e => authField('phone', e.target.value)} required/></label></div><label>Home club<select required value={authForm.branch_id} onChange={e => authField('branch_id', e.target.value)}><option value="">Choose a club</option>{branches.map(branch => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select></label></>}
    {authMode === 'login' && <><label>Email or phone<input type="text" autoComplete="username" value={authForm.email} onChange={e => authField('email', e.target.value)} required/></label><label>Password<input type="password" autoComplete="current-password" value={authForm.password} onChange={e => authField('password', e.target.value)} required/></label></>}
    {authMode === 'register' && authRegistrationStep === 2 && <><label>Create password<input type="password" autoComplete="new-password" value={authForm.password} onChange={e => authField('password', e.target.value)} required minLength={10}/></label><label>Confirm password<input type="password" autoComplete="new-password" value={authForm.password_confirmation} onChange={e => authField('password_confirmation', e.target.value)} required minLength={10}/></label></>}
    {authMode === 'verify' && <><label>Verification code<input inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={authForm.code} onChange={e => authField('code', e.target.value.replace(/\D/g, '').slice(0, 6))} required pattern="[0-9]{6}"/></label>{developmentOtp && new URLSearchParams(window.location.search).get('r') === 'testing' && <div className="auth-dev-otp" role="status"><span><i/> TEMPORARY TEST OTP <small>Expires in 10 minutes</small></span><strong>{developmentOtp}</strong><button type="button" onClick={async () => { try { await navigator.clipboard.writeText(developmentOtp); setAuthNotice('Code copied.'); } catch { setAuthNotice('Select and copy the code above.'); } }}>Copy code</button></div>}<button type="button" className="auth-resend" onClick={async () => { setAuthError(''); try { const testingMode = new URLSearchParams(window.location.search).get('r') === 'testing'; const route = `/api/v1/auth/verification-code${testingMode ? '?r=testing' : ''}`; const response = await memberRequest(route, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: authForm.email }) }); const result = await response.json(); if (!response.ok) throw new Error(result.message); setDevelopmentOtp(result.development_code || ''); setAuthNotice(result.development_code ? testingMode ? 'A fresh test code is ready below.' : 'A fresh local demo code is ready below.' : result.message); } catch (error) { setAuthError(error.message || 'Could not send a new code.'); } }}>Send a new code</button></>}
    {authMode === 'register' && authRegistrationStep === 2 && <div className="consent-list"><label><input type="checkbox" checked={authForm.terms_accepted} onChange={e => authField('terms_accepted', e.target.checked)} required/><span>I accept the terms of membership.</span></label><label><input type="checkbox" checked={authForm.privacy_accepted} onChange={e => authField('privacy_accepted', e.target.checked)} required/><span>I have read the privacy notice.</span></label><span className="consent-separator">Optional choices ? not required for membership</span>{[['health_consent','Fitness assessment and health information'],['ai_consent','AI-assisted training suggestions'],['progress_photo_consent','Progress photo storage']].map(([key,label])=><label key={key}><input type="checkbox" checked={authForm[key]} onChange={e => authField(key, e.target.checked)}/><span>{label}</span></label>)}</div>}
    {authError && <p className="auth-error" role="alert">{authError}</p>}{authNotice && <p className="auth-notice" role="status">{authNotice}</p>}
    {authMode === 'register' && authRegistrationStep === 2 && <button type="button" className="auth-resend auth-step-back" onClick={() => { setAuthError(''); setAuthNotice(''); setAuthRegistrationStep(1); }}>Back to your details</button>}<button className="member-primary auth-submit" disabled={authSubmitting}>{authSubmitting ? 'Please wait...' : authMode === 'register' ? authRegistrationStep === 1 ? 'Continue' : 'Create member account' : authMode === 'verify' ? 'Verify email address' : 'Sign in'} <ArrowRight size={16}/></button>
  </form><div className="auth-switch">{authMode === 'login' ? <span>New to Rightweigh? <button onClick={() => { setAuthError(''); setAuthNotice(''); setDevelopmentOtp(''); setAuthRegistrationStep(1); setAuthMode('register'); }}>Create account</button></span> : <span>Already have an account? <button onClick={() => { setAuthError(''); setAuthNotice(''); setDevelopmentOtp(''); setAuthMode('login'); }}>Sign in</button></span>}{authMode === 'verify' && <button className="auth-back" onClick={() => { setDevelopmentOtp(''); setAuthRegistrationStep(1); setAuthMode('register'); }}>Back to registration</button>}</div></section></div><div className="auth-bottom"><span>RIGHTWEIGH ? MEMBER SERVICES</span><span>SECURE MEMBER ACCESS</span></div></div>;

  if (authLoading && authToken) return <div className="member-auth-loading"><img src="/rightweigh-logo.png" alt=""/><span>Opening your member space </span></div>;
  if (!authToken) return renderAuth();

  return <div className={`member-app ${state.theme === 'light' ? 'member-light' : ''} ${!sidebarPinned ? 'sidebar-auto' : ''}`}>
    <aside onMouseEnter={() => setSidebarHovered(true)} onMouseLeave={() => setSidebarHovered(false)} className={`member-sidebar ${menuOpen ? 'sidebar-open' : ''} ${!sidebarPinned && !sidebarHovered ? 'sidebar-collapsed' : ''}`}><a className="member-brand" href="/" aria-label="Rightweigh public site"><img src="/rightweigh-logo.png" alt="Rightweigh"/><span>MEMBER SPACE</span></a><div className="member-club"><span className="club-mark">C</span><span><b>{liveMode ? (authMember?.branch_name || 'Home club') : 'Central Club'}</b><small>Home club</small></span><ChevronDown size={15}/></div><label className="member-search"><Activity size={15}/><input placeholder="Search menu" value={search} onChange={e => setSearch(e.target.value)}/><kbd>/</kbd></label><nav aria-label="Member navigation" className="member-nav">{visibleGroups.map(group=><div className="member-nav-group" key={group.label}><span className="member-nav-heading">{group.label}</span>{group.items.map(([name,Icon])=><button key={name} title={name} aria-label={name} className={active === name ? 'active' : ''} onClick={() => { setActive(name); setMenuOpen(false); }}><Icon size={17}/><span>{name}</span>{name === 'Messages' && <i className="unread-badge">2</i>}</button>)}</div>)}</nav><div className="member-sidebar-foot"><div className="help-card"><CircleHelp size={17}/><span><b>Need a hand?</b><small>We're happy to help.</small></span><ArrowRight size={14}/></div><button className="member-logout" onClick={() => setOpenDialog('logout')}><LogOut size={16}/> Sign out</button><button className="member-profile-mini" onClick={() => setActive('Profile & Settings')}><div className="profile-initials">{memberName.split(' ').map(part => part[0]).join('').slice(0,2)}</div><span><b>{memberName}</b><small>{liveMode ? 'Member account' : 'Local preview profile'}</small></span><MoreHorizontal size={17}/></button></div></aside>
    <div className="member-main"><header className="member-topbar"><button className="member-sidebar-toggle" aria-label={window.matchMedia('(max-width: 740px)').matches ? (menuOpen ? 'Close member menu' : 'Open member menu') : (sidebarPinned ? 'Enable hover collapse' : 'Lock sidebar open')} title={window.matchMedia('(max-width: 740px)').matches ? (menuOpen ? 'Close menu' : 'Open menu') : (sidebarPinned ? 'Auto-collapse on pointer leave ? click to unlock' : 'Hover expands ? click to lock open')} onClick={() => window.matchMedia('(max-width: 740px)').matches ? setMenuOpen(!menuOpen) : setSidebarPinned(!sidebarPinned)}>{window.matchMedia('(max-width: 740px)').matches ? (menuOpen ? <X size={20}/> : <Menu size={20}/>) : (sidebarPinned ? <PanelLeftClose size={19}/> : <PanelLeftOpen size={19}/>)}<span>Menu</span></button><div className="breadcrumbs"><span>Member space</span><i>/</i><b>{active}</b></div><div className="topbar-actions"><span className="topbar-branch"><span/> {liveMode ? 'Your home club' : 'Central Club'}</span><div className="notification-wrap"><button className="topbar-icon notification-trigger" aria-label={`Notifications${unreadNotifications ? `, ${unreadNotifications} unread` : ''}`} aria-expanded={notificationsOpen} onClick={() => setNotificationsOpen(value => !value)}><Bell size={18}/>{unreadNotifications > 0 && <i/>}</button>{notificationsOpen && <section className="notification-panel" aria-label="Notifications"><header><div><strong>Notifications</strong><small>{unreadNotifications ? `${unreadNotifications} unread` : "You're all caught up"}</small></div><button onClick={markAllNotificationsRead} disabled={!unreadNotifications}>Mark all as read</button></header><div className="notification-list">{notificationsAllowed && notifications.length ? notifications.map(item => <article className={`notification-item ${item.unread ? 'is-unread' : ''} ${openNotification === item.id ? 'is-open' : ''}`} key={item.id}><button onClick={() => openMemberNotification(item.id)} aria-expanded={openNotification === item.id}><span className="notification-dot"/><span className="notification-copy"><strong>{item.title}</strong><small>{item.time}</small></span><ChevronDown size={15}/></button>{openNotification === item.id && <p>{item.message}</p>}</article>) : <p className="notifications-empty">Notifications are turned off. Switch them on in Profile & Settings to see club updates.</p>}</div><footer>{notifications.length} updates for your member space</footer></section>}</div><button className="theme-toggle" aria-label={state.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} title={state.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} onClick={() => update('theme', state.theme === 'dark' ? 'light' : 'dark')}>{state.theme === 'dark' ? <Sun size={17}/> : <Moon size={17}/>}<span>{state.theme === 'dark' ? 'Light' : 'Dark'}</span></button><div className="profile-menu-wrap"><button className="topbar-user" aria-expanded={profileMenuOpen} onClick={() => setProfileMenuOpen(value => !value)}><span>{memberName.split(' ').map(part => part[0]).join('').slice(0,2)}</span><ChevronDown size={14}/></button>{profileMenuOpen && <div className="profile-menu"><div className="profile-menu-head"><strong>{memberName}</strong><small>{authMember?.email || ''}</small></div><button onClick={() => { setActive('Profile & Settings'); setProfileMenuOpen(false); }}>Profile & Settings</button><button onClick={() => { setActive('Profile & Settings'); setProfileMenuOpen(false); }}>Change password</button><button onClick={() => setOpenDialog('logout')}>Sign out</button></div>}</div></div></header><main className="member-content">{renderModule()}</main><footer className="member-footer"><span>RIGHTWEIGH ? MOVE ? LIFT ? TRANSFORM</span><span>{liveMode ? 'Secure member account ? Live API data' : 'Local member preview ? Member data remains on this device'}</span></footer></div>
    {workoutRunning && <div className="member-overlay" role="dialog" aria-modal="true" aria-labelledby="workout-title"><div className="workout-dialog"><button className="dialog-close" aria-label="Close workout" onClick={() => setWorkoutRunning(false)}><X size={20}/></button><span className="member-kicker">YOUR SESSION ? 01 / 05</span><div className="workout-live-icon"><Dumbbell size={26}/></div><div className="session-stopwatch" aria-live="polite"><span>SESSION TIME</span><strong>{formatDuration(workoutElapsed)}</strong></div><h2 id="workout-title">Goblet squat</h2><p>3 sets ? 10 reps ? 60 sec rest</p><div className="workout-log-fields"><label>Repetitions<input type="number" min="0" defaultValue="10"/></label><label>Load (kg)<input type="number" min="0" step="0.5" defaultValue="8"/></label></div><div className="workout-dialog-actions"><button className="outline-button" onClick={() => setRestRemaining(60)}>{restRemaining ? `Rest ${formatDuration(restRemaining)}` : 'Start rest timer'}</button><button className="member-primary" onClick={finishWorkout}>Finish session <Check size={16}/></button></div><button className="discomfort-link" onClick={() => notify('Coach notified about your discomfort report.')}>Report discomfort</button></div></div>}
    {!!openDialog && <div className="member-overlay" role="dialog" aria-modal="true" aria-labelledby="dialog-title" onClick={() => setOpenDialog('')}><div className="workout-dialog small-dialog" onClick={e => e.stopPropagation()}><button className="dialog-close" aria-label="Close" onClick={() => setOpenDialog('')}><X size={20}/></button><span className="member-kicker">RIGHTWEIGH MEMBER SERVICES</span><h2 id="dialog-title">{openDialog === 'qr' ? 'Club check-in' : openDialog === 'support' ? 'Talk to our team' : openDialog === 'logout' ? 'Sign out of this account?' : 'Member service'}</h2>{openDialog === 'qr' ? <>{liveMode ? <><p>Your short-lived check-in pass is issued by the member API. It expires automatically and can only be used once at your home club.</p>{qrCode ? <div className="qr-image-wrap"><img src={qrCode} alt="Time-limited Rightweigh club entry QR code"/><span>EXPIRES AFTER 90 SECONDS ? ONE USE</span></div> : <div className={`qr-placeholder ${qrStatus === 'loading' ? 'qr-loading' : ''}`}><ShieldCheck size={27}/><span>{qrStatus === 'loading' ? 'REQUESTING SECURE PASS...' : qrStatus || 'SECURE PASS UNAVAILABLE'}</span></div>}</> : <><p>Your secure, time-limited check-in pass appears here when the member API is connected. This local preview does not issue a valid access QR.</p><div className="qr-placeholder"><ShieldCheck size={27}/><span>SECURE PASS<br/>API CONNECTION REQUIRED</span></div></>}</> : openDialog === 'support' ? <form onSubmit={async e => { e.preventDefault(); if (!message.trim()) return; if (!authToken) { notify('Sign in to send a support request.'); return; } try { const body = new FormData(); body.append('subject', active === 'Messages' ? 'Member message' : `Message for ${moduleData.trainer[0]?.name || 'my coach'}`); body.append('description', message.trim()); if (messageFile) body.append('attachment', messageFile); const response = await memberRequest('/api/v1/member/support-tickets', { method: 'POST', body }); const result = await response.json(); if (!response.ok) throw new Error(result.message || 'Could not send your request.'); setModuleData(current => ({ ...current, tickets: [{ id: result.id, subject: active === 'Messages' ? 'Member message' : active, description: message.trim(), status: 'open' }, ...current.tickets] })); setOpenDialog(''); setMessage(''); setMessageFile(null); notify('Your request was sent to the club team.'); } catch (error) { notify(error.message); } }}><textarea aria-label="Message to support" placeholder="Write a message for your coach or club team..." value={message} onChange={e => setMessage(e.target.value)} required/><label className="message-attachment"><span>Attach progress, report or document</span><input type="file" accept="image/png,image/jpeg,image/webp,application/pdf,text/plain,.doc,.docx" onChange={e => setMessageFile(e.target.files?.[0] || null)}/>{messageFile && <small>{messageFile.name}</small>}</label><button className="member-primary">Send to support <ArrowRight size={16}/></button></form> : openDialog === 'logout' ? <><p>End your current member session on this device?</p><button className="member-primary" onClick={signOut}>Sign out <LogOut size={15}/></button></> : <p>Tell the Rightweigh team what you need and we?ll help with the next step.</p>}<button className="dialog-secondary" onClick={() => setOpenDialog('')}>{openDialog === 'logout' ? 'Stay signed in' : 'Close'}</button></div></div>}
    {toast && <div className="member-toast" role="status"><Check size={16}/>{toast}</div>}
  </div>;
}



