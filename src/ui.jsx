import { useEffect, useState } from 'react';

export function go(path) {
  window.location.hash = '#/' + path;
}
export function back(fallback = '') {
  if (window.history.length > 1) window.history.back();
  else go(fallback);
}

export function parseRoute() {
  const raw = window.location.hash.replace(/^#\/?/, '');
  const [path, qs] = raw.split('?');
  const parts = path.split('/').filter(Boolean);
  const query = Object.fromEntries(new URLSearchParams(qs || ''));
  return { name: parts[0] || 'home', id: parts[1], query };
}

export function useRoute() {
  const [r, setR] = useState(parseRoute);
  useEffect(() => {
    const f = () => { setR(parseRoute()); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);
  return r;
}

const P = {
  house: <path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  db: <path d="M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12" />,
  ruler: <><rect x="3" y="8" width="18" height="8" rx="2" /><path d="M7 8v3M11 8v4M15 8v3" /></>,
  dots: <path d="M5 12h.01M12 12h.01M19 12h.01" strokeWidth="2.6" />,
  up: <path d="M6 15l6-6 6 6" />,
  down: <path d="M6 9l6 6 6-6" />,
  x: <path d="M6 6l12 12M18 6L6 18" />,
};

export function Icon({ name, size = 22, sw = 1.6 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{P[name]}</svg>
  );
}

export function Check({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10" /></svg>
  );
}

export function Ring({ frac, size = 64, label }) {
  const r = 28, c = 2 * Math.PI * r;
  const f = Math.max(0, Math.min(1, frac));
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label={label} style={{ flex: 'none' }}>
      <circle cx="32" cy="32" r={r} fill="none" stroke="var(--line)" strokeWidth="4" />
      <circle cx="32" cy="32" r={r} fill="none" stroke="var(--deep)" strokeWidth="4" strokeLinecap="round" strokeDasharray={`${f * c} ${c}`} transform="rotate(-90 32 32)" />
    </svg>
  );
}

const NAV = [
  ['home', 'Главная', 'house'],
  ['history', 'История', 'clock'],
  ['exercises', 'Упражнения', 'db'],
  ['measures', 'Замеры', 'ruler'],
  ['more', 'Ещё', 'dots'],
];

export function Nav({ active }) {
  return (
    <nav className="nav" aria-label="Разделы">
      <div className="nav-in">
        {NAV.map(([k, label, ic]) => (
          <a key={k} href={'#/' + (k === 'home' ? '' : k)} className={active === k ? 'on' : ''}><Icon name={ic} />{label}</a>
        ))}
      </div>
    </nav>
  );
}

export function LineChart({ points, fmt = (v) => v, ariaLabel }) {
  if (!points || points.length < 2) return <p className="empty" style={{ padding: '28px 8px' }}>График появится после двух записей</p>;
  const W = 320, H = 110, padY = 10;
  const ys = points.map((p) => p.y);
  let min = Math.min(...ys), max = Math.max(...ys);
  if (max === min) { max += 1; min -= 1; }
  const x = (i) => 6 + (i * (W - 12)) / (points.length - 1);
  const y = (v) => padY + (H - 2 * padY) * (1 - (v - min) / (max - min));
  const pts = points.map((p, i) => `${x(i).toFixed(1)},${y(p.y).toFixed(1)}`).join(' ');
  const last = points[points.length - 1];
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H + 10}`} width="100%" role="img" aria-label={ariaLabel} style={{ display: 'block', marginTop: 10 }}>
        <line x1="0" y1={padY} x2={W} y2={padY} stroke="var(--sep)" vectorEffect="non-scaling-stroke" />
        <line x1="0" y1={H / 2 + 5} x2={W} y2={H / 2 + 5} stroke="var(--sep)" vectorEffect="non-scaling-stroke" />
        <line x1="0" y1={H} x2={W} y2={H} stroke="var(--line2)" vectorEffect="non-scaling-stroke" />
        <polyline points={pts} fill="none" stroke="var(--light)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        {points.length <= 24 && points.map((p, i) => <circle key={i} cx={x(i)} cy={y(p.y)} r="3" fill="var(--deep)" stroke="var(--light)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />)}
      </svg>
      <div className="rowx" style={{ marginTop: 4 }}>
        <span className="m">{points[0].label}</span>
        <span className="m soft">сейчас: {fmt(last.y)}</span>
        <span className="m">{last.label}</span>
      </div>
    </div>
  );
}

let toastSet = null;
export function toast(msg) { toastSet?.(msg); }
export function Toaster() {
  const [msg, setMsg] = useState(null);
  useEffect(() => { toastSet = setMsg; return () => { toastSet = null; }; }, []);
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(null), 2600); return () => clearTimeout(t); }, [msg]);
  return msg ? <div className="toast" role="status">{msg}</div> : null;
}

export function Back({ to, label }) {
  return <a href={'#/' + (to || '')} className="link" style={{ alignSelf: 'flex-start' }}>← {label}</a>;
}

let askSet = null;
export function ask(message, { ok = 'Да', cancel = 'Отмена', danger = false } = {}) {
  return new Promise((resolve) => {
    if (!askSet) { resolve(false); return; }
    askSet({ message, ok, cancel, danger, resolve });
  });
}
export function Dialogs() {
  const [d, setD] = useState(null);
  useEffect(() => { askSet = setD; return () => { askSet = null; }; }, []);
  if (!d) return null;
  const close = (v) => { setD(null); d.resolve(v); };
  return (
    <div role="dialog" aria-modal="true" style={{ position: 'fixed', inset: 0, zIndex: 60, background: 'rgba(5,3,4,.72)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', padding: '0 12px calc(env(safe-area-inset-bottom) + 12px)' }} onClick={() => close(false)}>
      <div className="cd" style={{ maxWidth: 496, padding: 18, borderColor: 'var(--tint)', boxShadow: '0 -10px 40px rgba(0,0,0,.6)' }} onClick={(e) => e.stopPropagation()}>
        <p style={{ margin: '0 0 16px', fontSize: 16, lineHeight: 1.5 }}>{d.message}</p>
        <div className="col">
          <button className="gb pr big wide" autoFocus onClick={() => close(true)}>{d.ok}</button>
          {d.cancel && <button className="gb wide" onClick={() => close(false)}>{d.cancel}</button>}
        </div>
      </div>
    </div>
  );
}
