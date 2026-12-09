import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles.css';
import './pages.css';

class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    console.error('Rightweigh workspace failed to render:', error);
    // A deployment can outlive a browser session. If an old role payload is
    // malformed, clear it once and reload into the normal sign-in screen
    // instead of leaving the user on a dead workspace page.
    const roleKeys = ['rightweigh-super-admin-token', 'rightweigh-branch-admin-token', 'rightweigh-trainer-token'];
    const hasRoleSession = roleKeys.some(key => localStorage.getItem(key));
    if (hasRoleSession && !sessionStorage.getItem('rightweigh-session-recovered')) {
      sessionStorage.setItem('rightweigh-session-recovered', '1');
      roleKeys.forEach(key => localStorage.removeItem(key));
      window.location.reload();
    }
  }

  render() {
    if (this.state.hasError) {
      return <main className="rw-boot-screen rw-boot-error" role="alert">
        <span className="rw-boot-mark" aria-hidden="true">RW</span>
        <span className="rw-boot-brand">RIGHTWEIGH</span>
        <strong>We couldn’t open this workspace.</strong>
        <span className="rw-boot-message">Your information is safe. Reload to try again.</span>
        <button type="button" onClick={() => window.location.reload()}>Reload workspace</button>
      </main>;
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')).render(<React.StrictMode><AppErrorBoundary><App /></AppErrorBoundary></React.StrictMode>);
