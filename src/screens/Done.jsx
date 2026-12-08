import { db, useExerciseMap, useWorkouts } from '../db.js';
import { useRef } from 'react';
import { workoutStats, workoutRecords, fmtVolume, dayLong, hhmm, setsText, doneSets, plural, coachPrompt } from '../util.js';
import { go, ask, toast } from '../ui.jsx';

export default function Done({ route }) {
  const noteRef = useRef(null);
  const id = Number(route.id);
  const fresh = !!route.query.fresh;
  const workouts = useWorkouts();
  const exMap = useExerciseMap();
  if (!workouts || !exMap) return null;
  const w = workouts.find((x) => x.id === id);
  if (!w) return <main className="screen nonav"><h1 className="h">Тренировка не найдена</h1><a className="gb" href="#/history">К истории</a></main>;

  const st = workoutStats(w, exMap);
  const recs = workoutRecords(w, workouts, exMap);
  const prevSame = [...workouts].reverse().find((x) => x.endedAt && x.id !== w.id && x.startedAt < w.startedAt && (w.templateId ? x.templateId === w.templateId : false));
  let compare = null;
  if (prevSame && st.volume > 0) {
    const pv = workoutStats(prevSame, exMap).volume;
    if (pv > 0) {
      const pct = Math.round(((st.volume - pv) / pv) * 100);
      compare = pct === 0 ? 'Объём такой же, как в прошлый раз' : `Объём на ${Math.abs(pct)}% ${pct > 0 ? 'больше' : 'меньше'}, чем в прошлый раз`;
    }
  }

  const finishUp = async () => {
    const n = structuredClone(w);
    n.entries = n.entries.map((e) => ({ ...e, sets: e.sets.filter((s) => s.done) })).filter((e) => e.sets.length);
    await db.workouts.put(n);
    go('');
  };
  const reopen = async () => {
    if (workouts.some((x) => !x.endedAt && x.id !== w.id)) { await ask('Сейчас идёт другая тренировка — сначала заверши её.', { ok: 'Понятно', cancel: null }); return; }
    await db.workouts.update(w.id, { endedAt: null });
    go('workout');
  };
  const remove = async () => {
    if (!(await ask('Удалить эту тренировку из истории? Отменить будет нельзя.'))) return;
    await db.workouts.delete(w.id);
    go('history');
  };


  const coach = async (mode) => {
    const note = noteRef.current?.value ?? w.note ?? '';
    if (note !== (w.note || '')) db.workouts.update(w.id, { note });
    const text = coachPrompt(w, workouts, exMap, note);
    if (mode === 'share' && navigator.share) {
      try { await navigator.share({ text }); return; } catch (e) { if (e?.name === 'AbortError') return; }
    }
    try { await navigator.clipboard.writeText(text); toast('Скопировано — вставь в чат с Claude'); }
    catch { toast('Не получилось скопировать'); }
  };

  const tile = (label, val) => (
    <div className="cd" style={{ padding: '12px 14px' }}><p className="m">{label}</p><p className="h" style={{ margin: '4px 0 0', fontSize: 24 }}>{val}</p></div>
  );

  return (
    <main className="screen nonav">
      {!fresh && <a href="#/history" className="link" style={{ alignSelf: 'flex-start' }}>← История</a>}
      <div className="center" style={{ paddingTop: fresh ? 8 : 0 }}>
        <p className="lb ac">{fresh ? 'Тренировка завершена' : 'Тренировка'}</p>
        <h1 className="h" style={{ margin: '10px 0 6px', fontSize: 36 }}>{w.name}</h1>
        <p className="m">{dayLong(w.startedAt).toLowerCase()} · {hhmm(w.startedAt)}–{hhmm(w.endedAt || Date.now())}</p>
      </div>
      <div className="grid2">
        {tile('Время', `${st.minutes} мин`)}
        {tile('Подходы', st.sets)}
        {tile('Объём', st.volume ? fmtVolume(st.volume) : '—')}
        {tile('Упражнения', st.exercises)}
      </div>

      {recs.length > 0 && (
        <div className="cd hl">
          <p className="lb ac">{recs.length === 1 ? 'Новый рекорд' : `Новые рекорды · ${recs.length}`}</p>
          {recs.map((r, k) => (
            <div key={k} style={{ marginTop: 10, paddingTop: k ? 10 : 0, borderTop: k ? '1px solid var(--tint)' : 0 }}>
              <div className="rowb"><span style={{ fontSize: 16 }}>{r.ex.name}</span><span className="h" style={{ fontSize: 17, whiteSpace: 'nowrap' }}>{r.value}</span></div>
              <p className="m" style={{ marginTop: 2 }}>{r.detail}</p>
            </div>
          ))}
        </div>
      )}
      {compare && <p className="m center">{compare}</p>}

      <div className="cd tight">
        {w.entries.filter((e) => doneSets(e).length && exMap[e.exerciseId]).map((e, k) => {
          const ex = exMap[e.exerciseId];
          return (
            <a key={k} href={`#/exercise/${ex.id}`} className="li" style={{ alignItems: 'flex-start', flexDirection: 'column', gap: 2 }}>
              <span>{ex.name}</span>
              <span className="m soft">{setsText(ex.kind, doneSets(e))}</span>
            </a>
          );
        })}
        {!w.entries.some((e) => doneSets(e).length) && <p className="empty">Нет отмеченных подходов</p>}
      </div>

      <label className="col" style={{ gap: 8 }}>
        <span className="lb">Заметка</span>
        <textarea ref={noteRef} key={w.id} className="fld" defaultValue={w.note || ''} placeholder="Как прошло? Сон, самочувствие, что поменять" onBlur={(e) => db.workouts.update(w.id, { note: e.target.value })} />
      </label>

      <div className="cd hl col" style={{ gap: 10 }}>
        <div><p className="h" style={{ margin: 0, fontSize: 18 }}>Разбор от Claude</p><p className="m" style={{ marginTop: 4, lineHeight: 1.5 }}>Соберу тренировку, прошлые результаты и твою заметку в готовый текст. Отправь его в приложение Claude — он оценит тренировку и подскажет, что поменять.</p></div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="gb pr" style={{ flex: 1 }} onClick={() => coach('share')}>Отправить в Claude</button>
          <button className="gb" style={{ flex: 1 }} onClick={() => coach('copy')}>Скопировать</button>
        </div>
      </div>

      {fresh ? (
        <div className="col" style={{ marginTop: 6 }}>
          <button className="gb pr big wide" onClick={finishUp}>Готово</button>
          <button className="gb wide" onClick={reopen}>Вернуться к тренировке</button>
        </div>
      ) : (
        <div className="col" style={{ marginTop: 6 }}>
          <a className="gb wide" href={`#/workout?id=${w.id}`}>Изменить подходы</a>
          <button className="link center" onClick={remove}>Удалить тренировку</button>
        </div>
      )}
      <p className="m center" style={{ fontSize: 12 }}>{st.sets} {plural(st.sets, ['подход', 'подхода', 'подходов'])} сохранено на этом телефоне</p>
    </main>
  );
}
