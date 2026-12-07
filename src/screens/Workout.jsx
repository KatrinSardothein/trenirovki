import { useEffect, useRef, useState } from 'react';
import { db, emptySet, useExerciseMap, useWorkouts } from '../db.js';
import { lastSets, setText, setsText, parseNum, fmtNum, fmtTime, dateMid, doneSets } from '../util.js';
import { go, Check, Ring, toast, ask } from '../ui.jsx';

let audioCtx = null;
function unlockAudio() {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
  } catch { /* no audio */ }
}
function beep() {
  try {
    if (!audioCtx) return;
    const t0 = audioCtx.currentTime;
    [0, 0.25, 0.5].forEach((d) => {
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.frequency.value = 880;
      g.gain.setValueAtTime(0.0001, t0 + d);
      g.gain.exponentialRampToValueAtTime(0.4, t0 + d + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + d + 0.18);
      o.connect(g).connect(audioCtx.destination);
      o.start(t0 + d);
      o.stop(t0 + d + 0.2);
    });
  } catch { /* no audio */ }
}

const clock = (ms) => {
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` : `${m}:${String(s % 60).padStart(2, '0')}`;
};

export default function Workout({ route, settings }) {
  const editId = route.query.id ? Number(route.query.id) : null;
  const workouts = useWorkouts();
  const exMap = useExerciseMap();
  const [open, setOpen] = useState(null);
  const [now, setNow] = useState(Date.now());
  const beeped = useRef(null);
  const w = workouts?.find((x) => (editId ? x.id === editId : !x.endedAt));

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (editId) return undefined;
    let lock = null;
    const req = async () => { try { lock = await navigator.wakeLock?.request('screen'); } catch { /* not supported */ } };
    req();
    const vis = () => { if (document.visibilityState === 'visible') req(); };
    document.addEventListener('visibilitychange', vis);
    return () => { document.removeEventListener('visibilitychange', vis); lock?.release?.().catch(() => {}); };
  }, [editId]);

  useEffect(() => {
    if (w?.restEndsAt && now >= w.restEndsAt && beeped.current !== w.restEndsAt) {
      beeped.current = w.restEndsAt;
      if (now - w.restEndsAt < 5000) beep();
    }
  }, [now, w?.restEndsAt]);

  if (!workouts || !exMap) return null;
  if (!w) {
    return (
      <main className="screen nonav">
        <h1 className="h">Тренировка не идёт</h1>
        <p className="m">Начни её с главной — из шаблона или пустую.</p>
        <a className="gb pr" href="#/">На главную</a>
      </main>
    );
  }

  const save = (fn) => {
    const next = structuredClone(w);
    fn(next);
    return db.workouts.put(next);
  };

  const firstOpen = w.entries.findIndex((e) => e.sets.some((s) => !s.done));
  const openIdx = open ?? (firstOpen === -1 ? 0 : firstOpen);

  const prevFor = (exId) => lastSets(exId, workouts, w.id);

  const placeholderFor = (entry, j, prev) => {
    const src = prev?.sets?.[j] || prev?.sets?.[prev.sets.length - 1] || (j > 0 ? entry.sets[j - 1] : null);
    return src || {};
  };

  const toggle = (i, j) => {
    unlockAudio();
    const entry = w.entries[i];
    const ex = exMap[entry.exerciseId];
    const s = entry.sets[j];
    if (s.done) { save((n) => { n.entries[i].sets[j].done = false; }); return; }
    const ph = placeholderFor(entry, j, prevFor(entry.exerciseId));
    const filled = { ...s };
    if (ex.kind === 'weight') { if (filled.w == null) filled.w = ph.w ?? null; if (filled.r == null) filled.r = ph.r ?? null; }
    if (ex.kind === 'reps' && filled.r == null) filled.r = ph.r ?? null;
    if (ex.kind === 'time' && filled.t == null) filled.t = ph.t ?? null;
    if ((ex.kind !== 'time' && !filled.r) || (ex.kind === 'time' && !filled.t)) {
      toast(ex.kind === 'time' ? 'Впиши время в секундах' : 'Впиши количество повторов');
      return;
    }
    filled.done = true;
    filled.doneAt = Date.now();
    const rest = ex.rest || settings.defaultRest || 90;
    save((n) => {
      n.entries[i].sets[j] = filled;
      if (!editId) { n.restEndsAt = Date.now() + rest * 1000; n.restTotal = rest; }
    });
    const allDone = entry.sets.every((x, k) => (k === j ? true : x.done));
    if (allDone) {
      const nextIdx = w.entries.findIndex((e, k) => k > i && e.sets.some((x) => !x.done));
      if (nextIdx !== -1) setOpen(nextIdx);
    }
  };

  const setVal = (i, j, field, raw) => {
    const v = field === 'w' ? parseNum(raw) : (raw.trim() === '' ? null : parseInt(raw, 10) || null);
    save((n) => { n.entries[i].sets[j][field] = v; });
  };

  const finish = async () => {
    if (editId) { go(`done/${w.id}`); return; }
    const any = w.entries.some((e) => doneSets(e).length);
    if (!any) {
      if (await ask('Ни одного подхода не отмечено. Удалить эту тренировку?')) { await db.workouts.delete(w.id); go(''); }
      return;
    }
    await save((n) => { n.endedAt = Date.now(); n.restEndsAt = null; });
    go(`done/${w.id}?fresh=1`);
  };

  const restLeft = w.restEndsAt ? w.restEndsAt - now : null;
  const showRest = !editId && w.restEndsAt && restLeft > -120000;
  const adjust = (sec) => save((n) => { n.restEndsAt = Math.max(Date.now(), n.restEndsAt) + sec * 1000; n.restTotal = Math.max(15, (n.restTotal || 90) + sec); });

  return (
    <main className="screen nonav" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 14px)' }}>
      <div className="rowx">
        {editId ? <a href={`#/done/${w.id}`} className="link">← Назад</a> : <a href="#/" className="link">‹ Свернуть</a>}
        <p className="lb ac">{editId ? 'Редактирование' : `идёт ${clock(now - w.startedAt)}`}</p>
      </div>
      <div className="rowx" style={{ alignItems: 'flex-end' }}>
        <h1 className="h" style={{ fontSize: 32, minWidth: 0 }}>{w.name}</h1>
        <button className="gb pr" onClick={finish}>{editId ? 'Сохранить' : 'Завершить'}</button>
      </div>

      {showRest && (
        <div className={'timer' + (restLeft <= 0 ? ' over' : '')}>
          <Ring frac={restLeft > 0 ? restLeft / ((w.restTotal || 90) * 1000) : 0} label={`Отдых, осталось ${fmtTime(Math.max(0, restLeft / 1000))}`} />
          <div style={{ flex: 1 }}>
            <p className="lb">{restLeft > 0 ? 'Отдых' : 'Отдых окончен'}</p>
            <div className="h" style={{ fontSize: 32, lineHeight: 1.1 }}>{restLeft > 0 ? fmtTime(Math.ceil(restLeft / 1000)) : 'Пора!'}</div>
          </div>
          {restLeft > 0 ? (
            <div style={{ display: 'flex', gap: 6 }}>
              <button className="gb" style={{ padding: '0 12px' }} onClick={() => adjust(-15)}>−15</button>
              <button className="gb" style={{ padding: '0 12px' }} onClick={() => adjust(15)}>+15</button>
              <button className="gb" style={{ padding: '0 12px' }} aria-label="Пропустить отдых" onClick={() => save((n) => { n.restEndsAt = null; })}>✕</button>
            </div>
          ) : (
            <button className="gb" onClick={() => save((n) => { n.restEndsAt = null; })}>Скрыть</button>
          )}
        </div>
      )}

      {w.entries.map((entry, i) => {
        const ex = exMap[entry.exerciseId];
        if (!ex) return null;
        const done = entry.sets.filter((s) => s.done).length;
        if (i !== openIdx) {
          return (
            <button key={i} className="cd rowx" onClick={() => setOpen(i)}>
              <span className="h" style={{ fontSize: 18 }}>{ex.name}</span>
              <span className={'lb' + (done === entry.sets.length && done ? ' ac' : '')}>{done === entry.sets.length && done ? 'готово' : `${done} из ${entry.sets.length}`}</span>
            </button>
          );
        }
        const prev = prevFor(ex.id);
        const one = ex.kind !== 'weight';
        return (
          <section key={i} className="cd">
            <div className="rowb"><a href={`#/exercise/${ex.id}`} className="h" style={{ fontSize: 20 }}>{ex.name}</a><span className="lb">{done} из {entry.sets.length}</span></div>
            <p className="m" style={{ margin: '4px 0 8px' }}>
              {prev ? `Прошлый раз, ${dateMid(prev.date)}: ${setsText(ex.kind, prev.sets)}` : 'Первый раз — прошлых результатов нет'}
              {ex.perSide ? ' · на каждую сторону' : ''}
            </p>
            <div className={'setrow head' + (one ? ' one' : '')}>
              <span className="lb">№</span><span className="lb">Прошлый</span>
              {ex.kind === 'weight' && <span className="lb center">кг</span>}
              <span className="lb center">{ex.kind === 'time' ? 'сек' : 'Повт'}</span><span />
            </div>
            {entry.sets.map((s, j) => {
              const ph = placeholderFor(entry, j, prev);
              const k = `${w.id}-${i}-${j}-${s.done}`;
              return (
                <div key={k} className={'setrow' + (one ? ' one' : '')}>
                  <span className="setno">{j + 1}</span>
                  <span className="m" style={{ fontSize: 14 }}>{prev?.sets?.[j] ? setText(ex.kind, prev.sets[j]) : '—'}</span>
                  {ex.kind === 'weight' && (
                    <input className="in" inputMode="decimal" aria-label={`Вес, подход ${j + 1}`} defaultValue={fmtNum(s.w)} placeholder={fmtNum(ph.w)} onChange={(e) => setVal(i, j, 'w', e.target.value)} />
                  )}
                  {ex.kind === 'time' ? (
                    <input className="in" inputMode="numeric" aria-label={`Время в секундах, подход ${j + 1}`} defaultValue={s.t ?? ''} placeholder={ph.t ?? ''} onChange={(e) => setVal(i, j, 't', e.target.value)} />
                  ) : (
                    <input className="in" inputMode="numeric" aria-label={`Повторы, подход ${j + 1}`} defaultValue={s.r ?? ''} placeholder={ph.r ?? ''} onChange={(e) => setVal(i, j, 'r', e.target.value)} />
                  )}
                  <button className={'ck' + (s.done ? ' on' : '')} aria-label={s.done ? `Подход ${j + 1} выполнен, снять отметку` : `Отметить подход ${j + 1}`} aria-pressed={s.done} onClick={() => toggle(i, j)}><Check /></button>
                </div>
              );
            })}
            <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
              <button className="gb dash" style={{ flex: 1 }} onClick={() => save((n) => { n.entries[i].sets.push(emptySet()); })}>+ Подход</button>
              <button className="gb dash" style={{ flex: 1 }} disabled={entry.sets.length <= 1} onClick={() => save((n) => { n.entries[i].sets.pop(); })}>− Подход</button>
            </div>
            <button className="link" style={{ marginTop: 6, fontSize: 13 }} onClick={async () => { if (await ask(`Убрать «${ex.name}» из этой тренировки?`)) { save((n) => { n.entries.splice(i, 1); }); setOpen(null); } }}>Убрать из тренировки</button>
          </section>
        );
      })}

      <a href={`#/exercises?pick=workout${editId ? `&id=${w.id}` : ''}`} className="gb dash wide">+ Добавить упражнение</a>
    </main>
  );
}
