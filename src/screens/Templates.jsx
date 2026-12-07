import { useEffect } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, startWorkout, useExerciseMap, useTemplates, useWorkouts } from '../db.js';
import { plural, fmtTime } from '../util.js';
import { go, Icon, Nav, ask } from '../ui.jsx';

export default function Templates() {
  const templates = useTemplates();
  if (!templates) return null;
  return (
    <>
      <main className="screen">
        <a href="#/" className="link" style={{ alignSelf: 'flex-start' }}>← Главная</a>
        <h1 className="h">Шаблоны</h1>
        <p className="m">Шаблон — это список упражнений с числом подходов. Из него стартует тренировка.</p>
        <div className="cd tight">
          {templates.map((t) => (
            <a key={t.id} href={`#/template/${t.id}`} className="li">
              <span className="h" style={{ fontSize: 18 }}>{t.name}</span>
              <span className="m">{t.items.length} упр. ›</span>
            </a>
          ))}
          {!templates.length && <p className="empty">Пока нет ни одного шаблона</p>}
        </div>
        <a href="#/template/new" className="gb pr wide">+ Новый шаблон</a>
      </main>
      <Nav active="home" />
    </>
  );
}

export function TemplateEdit({ route, settings }) {
  const isNew = route.id === 'new';
  const id = isNew ? null : Number(route.id);
  const t = useLiveQuery(() => (id ? db.templates.get(id) : null), [id]);
  const exMap = useExerciseMap();
  const workouts = useWorkouts();
  const all = useTemplates();

  useEffect(() => {
    if (!isNew || !all) return;
    const order = all.length ? Math.max(...all.map((x) => x.order || 0)) + 1 : 0;
    db.templates.add({ name: 'Новая тренировка', order, items: [] }).then((nid) => window.location.replace(`#/template/${nid}`));
  }, [isNew, !!all]); // eslint-disable-line react-hooks/exhaustive-deps

  if (isNew || !t || !exMap || !workouts) return null;

  const save = (fn) => { const n = structuredClone(t); fn(n); return db.templates.put(n); };
  const items = t.items.filter((it) => exMap[it.exerciseId]);
  const totalSets = items.reduce((a, it) => a + (it.sets || 0), 0);
  const estMin = Math.round(items.reduce((a, it) => a + (it.sets || 0) * ((exMap[it.exerciseId].rest || settings.defaultRest) + 45), 0) / 60);

  const start = async () => {
    if (workouts.some((w) => !w.endedAt)) { if (await ask('Сейчас уже идёт тренировка. Открыть её?')) go('workout'); return; }
    await startWorkout(t.id);
    go('workout');
  };
  const remove = async () => {
    if (!(await ask(`Удалить шаблон «${t.name}»? История тренировок останется.`))) return;
    await db.templates.delete(t.id);
    go('templates');
  };
  const move = (i, d) => save((n) => { const j = i + d; if (j < 0 || j >= n.items.length) return; [n.items[i], n.items[j]] = [n.items[j], n.items[i]]; });

  return (
    <main className="screen nonav">
      <div className="rowx"><a href="#/" className="link">← Готово</a><p className="lb">Шаблон</p><button className="link" onClick={remove}>Удалить</button></div>
      <input key={t.id} className="fld h" aria-label="Название шаблона" defaultValue={t.name} style={{ fontSize: 24, minHeight: 56 }} onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== t.name) db.templates.update(t.id, { name: v }); }} />
      <p className="m">{items.length} {plural(items.length, ['упражнение', 'упражнения', 'упражнений'])} · {totalSets} {plural(totalSets, ['подход', 'подхода', 'подходов'])} · около {estMin} мин</p>

      <div className="cd tight">
        {t.items.map((it, i) => {
          const ex = exMap[it.exerciseId];
          if (!ex) return null;
          return (
            <div key={i} className="li" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8, padding: '10px 12px 10px 14px' }}>
              <div className="rowx">
                <div style={{ minWidth: 0 }}><p style={{ margin: 0, fontSize: 15 }}>{ex.name}</p><p className="m" style={{ fontSize: 12 }}>отдых {fmtTime(ex.rest || settings.defaultRest)}{ex.perSide ? ' · на сторону' : ''}</p></div>
                <button className="ck" style={{ borderColor: 'var(--line2)' }} aria-label={`Убрать ${ex.name}`} onClick={() => save((n) => { n.items.splice(i, 1); })}><Icon name="x" size={16} /></button>
              </div>
              <div className="rowx">
                <div style={{ display: 'flex', gap: 6 }}>
                  <button className="ck" style={{ borderColor: 'var(--line2)' }} aria-label="Выше" disabled={i === 0} onClick={() => move(i, -1)}><Icon name="up" size={18} /></button>
                  <button className="ck" style={{ borderColor: 'var(--line2)' }} aria-label="Ниже" disabled={i === t.items.length - 1} onClick={() => move(i, 1)}><Icon name="down" size={18} /></button>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span className="m">подходов</span>
                  <button className="ck" aria-label="Меньше подходов" onClick={() => save((n) => { n.items[i].sets = Math.max(1, (n.items[i].sets || 3) - 1); })}>−</button>
                  <span className="h" style={{ width: 24, textAlign: 'center', fontSize: 18 }}>{it.sets}</span>
                  <button className="ck" aria-label="Больше подходов" onClick={() => save((n) => { n.items[i].sets = Math.min(12, (n.items[i].sets || 3) + 1); })}>+</button>
                </div>
              </div>
            </div>
          );
        })}
        {!t.items.length && <p className="empty">Добавь упражнения в шаблон</p>}
      </div>
      <a href={`#/exercises?pick=template&id=${t.id}`} className="gb dash wide">+ Добавить упражнение</a>
      <button className="gb pr big wide" style={{ marginTop: 6 }} onClick={start} disabled={!items.length}>Начать тренировку</button>
    </main>
  );
}
