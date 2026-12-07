import { useLiveQuery } from 'dexie-react-hooks';
import { db, startWorkout, useTemplates, useWorkouts, useExerciseMap } from '../db.js';
import { dayLong, agoText, dayShort, workoutStats, plural, daysBetween } from '../util.js';
import { go, Nav, ask } from '../ui.jsx';

export default function Home({ settings }) {
  const templates = useTemplates();
  const workouts = useWorkouts();
  const exMap = useExerciseMap();
  const measures = useLiveQuery(() => db.measurements.orderBy('date').toArray(), []);
  if (!templates || !workouts || !exMap || !measures) return null;

  const active = workouts.find((w) => !w.endedAt);
  const finished = workouts.filter((w) => w.endedAt);
  const last = finished[finished.length - 1];
  const lastOf = (tid) => {
    for (let i = finished.length - 1; i >= 0; i--) if (finished[i].templateId === tid) return finished[i].startedAt;
    return null;
  };
  const start = async (tid) => {
    if (active) {
      if (await ask('Сейчас уже идёт тренировка. Открыть её?')) go('workout');
      return;
    }
    await startWorkout(tid);
    go('workout');
  };

  const lastMeasure = measures[measures.length - 1];
  const measureAge = lastMeasure ? daysBetween(lastMeasure.date, Date.now()) : null;
  const measureDue = !lastMeasure || measureAge >= settings.measureEvery;
  const backupAge = settings.lastBackupAt ? daysBetween(settings.lastBackupAt, Date.now()) : null;
  const backupDue = finished.length > 0 && (backupAge == null || backupAge >= 7);

  return (
    <>
      <main className="screen">
        <div><p className="lb ac">{dayLong(Date.now())}</p><h1 className="h" style={{ marginTop: 8, fontSize: 36 }}>Сегодня</h1></div>

        {active && (
          <a href="#/workout" className="cd hl rowx">
            <div><p className="lb ac">Тренировка идёт</p><p className="h" style={{ margin: '6px 0 2px', fontSize: 20 }}>{active.name}</p><p className="m">{workoutStats(active, exMap).sets} подходов · {Math.round((Date.now() - active.startedAt) / 60000)} мин</p></div>
            <span className="gb pr">Продолжить</span>
          </a>
        )}

        <div className="rowb" style={{ marginTop: 4 }}><p className="lb">Шаблоны</p><a href="#/templates" className="link" style={{ padding: '6px 0', fontSize: 13 }}>Изменить</a></div>
        {templates.map((t) => (
          <div key={t.id} className="cd rowx">
            <a href={`#/template/${t.id}`} style={{ flex: 1, minWidth: 0 }}>
              <p className="h" style={{ margin: 0, fontSize: 20 }}>{t.name}</p>
              <p className="m">{t.items.length} {plural(t.items.length, ['упражнение', 'упражнения', 'упражнений'])} · {agoText(lastOf(t.id))}</p>
            </a>
            <button className="gb ol" onClick={() => start(t.id)}>Начать</button>
          </div>
        ))}
        <button className="gb dash wide" onClick={() => start(null)}>+ Пустая тренировка</button>

        {last && (
          <>
            <p className="lb" style={{ marginTop: 4 }}>Последняя тренировка</p>
            <a href={`#/done/${last.id}`} className="cd">
              <div className="rowb"><p className="h" style={{ margin: 0, fontSize: 19 }}>{last.name}</p><span className="m">{dayShort(last.startedAt)}</span></div>
              {(() => { const s = workoutStats(last, exMap); return <p className="m" style={{ marginTop: 4 }}>{s.minutes} мин · {s.exercises} упр. · {s.sets} {plural(s.sets, ['подход', 'подхода', 'подходов'])}</p>; })()}
            </a>
          </>
        )}

        {measureDue && (
          <a href="#/measure-new" className="cd hl rowx">
            <div><p className="h" style={{ margin: 0, fontSize: 18 }}>{lastMeasure ? 'Пора обновить замеры' : 'Внеси первые замеры'}</p><p className="m">{lastMeasure ? `Последние — ${agoText(lastMeasure.date)}` : 'Вес и обхваты, раз в месяц'}</p></div>
            <span className="gb pr">Внести</span>
          </a>
        )}
        {backupDue && (
          <a href="#/more" className="cd rowx" style={{ borderColor: 'var(--tint)' }}>
            <div><p className="h" style={{ margin: 0, fontSize: 18 }}>Сделай бэкап</p><p className="m">{backupAge == null ? 'Копии данных ещё не было' : `Последний — ${agoText(settings.lastBackupAt)}`}</p></div>
            <span className="gb ol">Открыть</span>
          </a>
        )}
      </main>
      <Nav active="home" />
    </>
  );
}
