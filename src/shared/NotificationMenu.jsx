import { useState } from 'react';
import { Bell, CheckCheck, ChevronRight } from 'lucide-react';
import './notification-menu.css';

export default function NotificationMenu({ items = [], onOpen, onManage, onEmptyAction, emptyActionLabel = 'Open announcements', label = 'Notifications' }) {
  const [open, setOpen] = useState(false);
  const [read, setRead] = useState(() => new Set());
  const unread = items.filter(item => !read.has(String(item.id))).length;
  return <div className="rw-notification-wrap">
    <button className="rw-notification-trigger" aria-label={`${label}${unread ? `, ${unread} unread` : ''}`} aria-expanded={open} title={label} onClick={() => setOpen(value => { const next = !value; if (next) onOpen?.(); return next; })}><Bell size={18}/>{unread > 0 && <i/>}</button>
    {open && <section className="rw-notification-panel" aria-label={label}>
      <header><div><strong>{label}</strong><small>{unread ? `${unread} unread` : 'You’re all caught up'}</small></div><button disabled={!unread} onClick={() => setRead(new Set(items.map(item => String(item.id))))}><CheckCheck size={14}/> Read all</button></header>
      <div className="rw-notification-list">{items.length ? items.map(item => <button className={`rw-notification-item ${!read.has(String(item.id)) ? 'is-unread' : ''}`} key={item.id} onClick={() => { setRead(current => new Set([...current, String(item.id)])); item.action?.(); setOpen(false); }}><i/><span><b>{item.title}</b><small>{item.detail}</small></span><ChevronRight size={15}/></button>) : <div className="rw-notification-empty">No new notifications. Updates will appear here when they arrive.{onEmptyAction && <button onClick={() => { setOpen(false); onEmptyAction(); }}>{emptyActionLabel}<ChevronRight size={13}/></button>}</div>}</div>
      {onManage && <footer><button onClick={() => { setOpen(false); onManage(); }}>Notification settings <ChevronRight size={14}/></button></footer>}
    </section>}
  </div>;
}
