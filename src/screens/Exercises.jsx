import { useEffect, useState } from 'react';
import { db, emptySet, GROUPS, KINDS, useExercises, useExerciseMap, useWorkouts } from '../db.js';
import { exerciseHistory, entryBest, lastSets, setText, setsText, fmtNum, fmtTime, parseNum, dateShort } from '../util.js';
import { go, Nav, LineChart, toast, ask } from '../ui.jsx';

async function addTo(pick, targetId, exId) {
  if (pick === 'template') {
    const t = await db.templates.get(targetId);
    t.items.push({ exerciseId: exId, sets: 3 });
    await db.templates.put(t);
    go(`template/${targetId}`);
  } else if (pick === 'workout') {
    const all = await db.workouts.toArray();
    const w = targetId ? all.find((x) => x.id === targetId) : all.find((x) => !x.endedAt);
    if (!w) { go(''); return; }
    w.entries.push({ exerciseId: exId, sets: [emptySet(), emptySet(), emptySet()] });
    await db.workouts.put(w);
    go(targetId ? `workout?id=${targetId}` : 'workout');
  }
}

const kindLabel = (ex) => (ex.kind === 'weight' ? 'вес × повторы' : ex.kind === 'reps' ? 'повторы' : 'время') + (ex.perSide ? ' · на сторону' : '');

export default function Exercises({ route }) {
  const pick = route.query.pick;
  const targetId = route.query.id ? Number(route.query.id) : null;
  const list = useExercises();
  const workouts = useWorkouts();
  const [q, setQ] = useState('');
  const [g, setG] = useState(null);
  if (!list || !workouts) return null;

  const active = list.filter((e) => !e.archived);
  const groups = GROUPS.filter((gr) => active.some((e) => e.group === gr));
  const shown = active.filter((e) => (!g || e.group === g) && (!q || e.name.toLowerCase().includes(q.toLowerCase())));
  const newHref = `#/exercise-edit/new${pick ? `?pick=${pick}${targetId ? `&id=${targetId}` : ''}` : ''}`;

  return (
    <>
      <main className={'screen' + (pick ? ' nonav' : '')} style={{ gap: 12 }}>
        {pick && <a href={pick === 'template' ? `#/template/${targetId}` : `#/workout${targetId ? `?id=${targetId}` : ''}`} className="link" style={{ alignSelf: 'flex-start' }}>← Отмена</a>}
        <div className="rowx"><h1 className="h">{pick ? 'Выбери упражнение' : 'Упражнения'}</h1><a href={newHref} className="gb pr">+ Новое</a></div>
        <input className="fld" type="search" aria-label="Поиск упражнений" placeholder="Поиск" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="chips">
          <button className={'ch' + (!g ? ' on' : '')} onClick={() => setG(null)}>Все</button>
          {groups.map((gr) => <button key={gr} className={'ch' + (g === gr ? ' on' : '')} onClick={() => setG(gr)}>{gr}</button>)}
        </div>
        {GROUPS.map((gr) => {
          const items = shown.filter((e) => e.group === gr).sort((a, b) => a.name.localeCompare(b.name, 'ru'));
          if (!items.length) return null;
          return (
            <section key={gr} className="col" style={{ gap: 8 }}>
              <p className="lb">{gr}</p>
              <div className="cd tight">
                {items.map((ex) => {
                  const last = lastSets(ex.id, workouts);
                  const best = last ? entryBest(ex.kind, last.sets) : null;
                  const lastTxt = !best ? '' : ex.kind === 'weight' ? setText('weight', best.bestSet) : ex.kind === 'reps' ? String(best.reps) : fmtTime(best.time);
                  const inner = (<><div style={{ minWidth: 0 }}><p style={{ margin: 0, fontSize: 16 }}>{ex.name}</p><p className="m">{kindLabel(ex)}</p></div><span className="m soft" style={{ whiteSpace: 'nowrap' }}>{pick ? '+' : lastTxt}</span></>);
                  return pick
                    ? <button key={ex.id} className="li" onClick={() => addTo(pick, targetId, ex.id)}>{inner}</button>
                    : <a key={ex.id} href={`#/exercise/${ex.id}`} className="li">{inner}</a>;
                })}
              </div>
            </section>
          );
        })}
        {!shown.length && <p className="empty">Ничего не нашлось. Добавь своё упражнение кнопкой «+ Новое».</p>}
      </main>
      {!pick && <Nav active="exercises" />}
    </>
  );
}

const METRICS = {
  weight: [['w', 'Вес'], ['e', '1ПМ'], ['v', 'Объём']],
  reps: [['r', 'Повторы'], ['s', 'Сумма']],
  time: [['t', 'Время']],
};

export function Exercise({ route }) {
  const id = Number(route.id);
  const exMap = useExerciseMap();
  const workouts = useWorkouts();
  const [metric, setMetric] = useState(null);
  if (!exMap || !workouts) return null;
  const ex = exMap[id];
  if (!ex) return <main className="screen"><h1 className="h">Упражнение не найдено</h1></main>;

  const hist = exerciseHistory(id, workouts);
  const bests = hist.map((h) => ({ ...h, b: entryBest(ex.kind, h.sets) }));
  const m = metric || METRICS[ex.kind][0][0];
  const val = (b) => ({ w: b.maxW, e: Math.round(b.e1rm * 10) / 10, v: Math.round(b.volume), r: b.reps, s: b.total, t: b.time }[m]);
  const points = bests.map((h) => ({ label: dateShort(h.date), y: val(h.b) }));
  const fmt = (v) => (m === 't' ? fmtTime(v) : m === 'v' ? `${Math.round(v).toLocaleString('ru-RU')} кг` : m === 'w' || m === 'e' ? `${fmtNum(v)} кг` : String(v));

  const argmax = (f) => bests.reduce((a, h) => (a && f(a.b) >= f(h.b) ? a : h), null);
  const tiles = [];
  if (bests.length) {
    if (ex.kind === 'weight') {
      const a = argmax((b) => b.maxW), b = argmax((x) => x.e1rm);
      tiles.push(['Макс. вес', `${fmtNum(a.b.maxW)} кг`, dateShort(a.date)], ['Расч. 1ПМ', `${fmtNum(Math.round(b.b.e1rm))} кг`, dateShort(b.date)], ['Лучший сет', setText('weight', b.b.bestSet).replace(' × ', '×'), dateShort(b.date)]);
    } else if (ex.kind === 'reps') {
      const a = argmax((b) => b.reps);
      tiles.push(['Макс. повторов', String(a.b.reps), dateShort(a.date)], ['Подходов', String(hist.reduce((s, h) => s + h.sets.length, 0)), 'всего'], ['Тренировок', String(hist.length), 'всего']);
    } else {
      const a = argmax((b) => b.time);
      tiles.push(['Макс. время', fmtTime(a.b.time), dateShort(a.date)], ['Подходов', String(hist.reduce((s, h) => s + h.sets.length, 0)), 'всего'], ['Тренировок', String(hist.length), 'всего']);
    }
  }

  return (
    <>
      <main className="screen" style={{ gap: 12 }}>
        <a href="#/exercises" className="link" style={{ alignSelf: 'flex-start' }}>← Упражнения</a>
        <div className="rowx" style={{ alignItems: 'flex-start' }}>
          <div style={{ minWidth: 0 }}><h1 className="h" style={{ fontSize: 28 }}>{ex.name}</h1><p className="m" style={{ marginTop: 6 }}>{ex.group} · {kindLabel(ex)}</p></div>
          <a href={`#/exercise-edit/${ex.id}`} className="gb">Изменить</a>
        </div>
        {ex.note && <p className="m soft" style={{ lineHeight: 1.5 }}>{ex.note}</p>}

        {tiles.length ? (
          <>
            <p className="lb">Личные рекорды</p>
            <div className="grid3">
              {tiles.map(([l, v, d], k) => (
                <div key={k} className={'cd tile' + (k === 1 && ex.kind === 'weight' ? ' hl' : '')}><p className="m" style={{ fontSize: 12 }}>{l}</p><p className="h v" style={k === 1 && ex.kind === 'weight' ? { color: 'var(--light)' } : null}>{v}</p><p className="m" style={{ fontSize: 11 }}>{d}</p></div>
              ))}
            </div>
            <div className="cd">
              <div className="rowx"><p className="h" style={{ margin: 0, fontSize: 18 }}>Прогресс</p>
                <div style={{ display: 'flex', gap: 4 }}>{METRICS[ex.kind].map(([k, l]) => <button key={k} className={'ch' + (m === k ? ' on' : '')} style={{ minHeight: 32, padding: '0 10px' }} onClick={() => setMetric(k)}>{l}</button>)}</div>
              </div>
              <LineChart points={points} fmt={fmt} ariaLabel={`График: ${ex.name}`} />
            </div>
            <p className="lb">История</p>
            <div className="cd tight">
              {[...hist].reverse().slice(0, 15).map((h) => (
                <a key={h.workoutId} href={`#/done/${h.workoutId}`} className="li"><span className="h" style={{ fontSize: 15, whiteSpace: 'nowrap' }}>{dateShort(h.date)}</span><span className="m soft" style={{ textAlign: 'right' }}>{setsText(ex.kind, h.sets)}</span></a>
              ))}
            </div>
          </>
        ) : (
          <p className="empty">Пока нет ни одного подхода. Рекорды и график появятся после первой тренировки с этим упражнением.</p>
        )}
      </main>
      <Nav active="exercises" />
    </>
  );
}

export function ExerciseEdit({ route, settings }) {
  const isNew = route.id === 'new';
  const id = isNew ? null : Number(route.id);
  const exMap = useExerciseMap();
  const [f, setF] = useState(null);

  useEffect(() => {
    if (!exMap || f) return;
    const ex = id ? exMap[id] : null;
    setF(ex ? { ...ex, step: fmtNum(ex.step), rest: String(ex.rest || '') } : { name: '', group: 'Ноги', kind: 'weight', perSide: false, step: fmtNum(settings.weightStep), rest: String(settings.defaultRest), note: '' });
  }, [exMap]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!f) return null;
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const pick = route.query.pick;
  const targetId = route.query.id ? Number(route.query.id) : null;

  const saveIt = async () => {
    const name = f.name.trim();
    if (!name) { toast('Впиши название'); return; }
    const rec = { name, group: f.group, kind: f.kind, perSide: !!f.perSide, step: f.kind === 'weight' ? (parseNum(f.step) || 2.5) : null, rest: parseInt(f.rest, 10) || settings.defaultRest, note: f.note.trim(), archived: false };
    if (id) {
      await db.exercises.update(id, rec);
      go(`exercise/${id}`);
    } else {
      const nid = await db.exercises.add({ ...rec, createdAt: Date.now() });
      if (pick) await addTo(pick, targetId, nid);
      else go(`exercise/${nid}`);
    }
  };
  const hide = async () => {
    if (!(await ask(`Скрыть «${f.name}» из списка? История и рекорды сохранятся.`))) return;
    await db.exercises.update(id, { archived: true });
    go('exercises');
  };

  return (
    <main className="screen nonav" style={{ gap: 12 }}>
      <div className="rowx"><a href={id ? `#/exercise/${id}` : '#/exercises'} className="link" style={{ width: 70 }}>Отмена</a><p className="lb">{id ? 'Упражнение' : 'Новое упражнение'}</p><span style={{ width: 70 }} /></div>
      <label className="col" style={{ gap: 8 }}><span className="lb">Название</span><input className="fld h" style={{ fontSize: 19 }} value={f.name} placeholder="Например, жим гантелей сидя" onChange={(e) => set('name', e.target.value)} /></label>
      <div className="col" style={{ gap: 8 }}><p className="lb">Группа мышц</p>
        <div className="chips wrap">{GROUPS.map((g) => <button key={g} className={'ch' + (f.group === g ? ' on' : '')} onClick={() => set('group', g)}>{g}</button>)}</div>
      </div>
      <div className="col" style={{ gap: 8 }}><p className="lb">Как записывать</p>
        {Object.entries(KINDS).map(([k, v]) => (
          <button key={k} className={'cd rowx' + (f.kind === k ? ' hl' : '')} style={{ padding: '9px 14px' }} aria-pressed={f.kind === k} onClick={() => set('kind', k)}>
            <span><span style={{ display: 'block', fontSize: 16 }}>{v.label}</span><span className="m" style={{ display: 'block' }}>{v.hint}</span></span>
            <span className={'radio' + (f.kind === k ? ' on' : '')} />
          </button>
        ))}
      </div>
      <button className={'cd rowx' + (f.perSide ? ' hl' : '')} style={{ padding: '9px 14px' }} aria-pressed={f.perSide} onClick={() => set('perSide', !f.perSide)}>
        <span><span style={{ display: 'block', fontSize: 16 }}>На каждую сторону</span><span className="m" style={{ display: 'block' }}>выпады, мёртвый жук — повторы на одну ногу или руку</span></span>
        <span className={'radio' + (f.perSide ? ' on' : '')} />
      </button>
      <div className="grid2">
        {f.kind === 'weight' && <label className="col" style={{ gap: 8 }}><span className="lb">Шаг веса, кг</span><input className="fld" inputMode="decimal" value={f.step} onChange={(e) => set('step', e.target.value)} /></label>}
        <label className="col" style={{ gap: 8 }}><span className="lb">Отдых, сек</span><input className="fld" inputMode="numeric" value={f.rest} onChange={(e) => set('rest', e.target.value)} /></label>
      </div>
      <label className="col" style={{ gap: 8 }}><span className="lb">Заметка по технике</span><textarea className="fld" value={f.note} placeholder="Например: лопатки сведены, без рывка" onChange={(e) => set('note', e.target.value)} /></label>
      <button className="gb pr big wide" style={{ marginTop: 4 }} onClick={saveIt}>Сохранить</button>
      {id && <button className="link center" onClick={hide}>Скрыть упражнение</button>}
    </main>
  );
}
