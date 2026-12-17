import { CYCLES } from './data.js';
import SettingsMenu from './SettingsMenu.jsx';
import './cyclePlanner.css';
import './console.css';

export function SiteHeader({ cycle, onCycle, ...settings }) {
  const roadmap = location.pathname.startsWith('/roadmap');
  return (
    <header className="cp-header">
      <a className="brand" href="/">Next<span>Rebirth</span></a>
      <div className="cp-cycles">
        {CYCLES.map((_, i) => (
          <button key={i} aria-pressed={cycle === i + 1} onClick={() => onCycle(i + 1)}>Cycle {i + 1}</button>
        ))}
      </div>
      <a href={roadmap ? '/' : '/roadmap.html'}>{roadmap ? 'Planner' : 'Roadmap'}</a>
      <SettingsMenu {...settings} />
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <a href="/">Planner</a>
      <a href="/roadmap.html">Rebirth Roadmap</a>
      <a href="/how-to.html">How to use</a>
      <a href="/about.html">About</a>
      <a href="/contact.html">Contact</a>
      <a href="/privacy.html">Privacy Policy</a>
    </footer>
  );
}
