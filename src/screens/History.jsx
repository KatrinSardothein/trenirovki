import { useExerciseMap, useWorkouts } from '../db.js';
import { workoutStats, workoutRecords, dayShort, plural, weekStreak, MON_NOM } from '../util.js';
import { Nav } from '../ui.jsx';

export default function History() {
  const workouts = useWorkouts();
  const exMap = useExerciseMap();
  if (!workouts || !exMap) return null;
  const done = workouts.filter((w) => w.endedAt);
  const now = new Date();
  const ym = (ts) => { const d = new Date(ts); return d.getFullYear() * 12 + d.getMonth(); };
  const cur = now.getFullYear() * 12 + now.getMonth();
  const thisM = done.filter((w) => ym(w.startedAt) === cur).length;
  const prevM = done.filter((w) => ym(w.startedAt) === cur - 1).length;
  const streak = weekStreak(done);

  const groups = [];
  for (const w of [...done].reverse()) {
    const k = ym(w.startedAt);
    let g = groups[groups.length - 1];
    if (!g || g.k !== k) { const d = new Date(w.startedAt); g = { k, title: MON_NOM[d.getMonth()] + (d.getFullYear() !== now.getFullYear() ? ` ${d.getFullYear()}` : ''), items: [] }; groups.push(g); }
    g.items.push(w);
  }

  const stat = (label, val) => <div className="cd tile"><p className="m" style={{ fontSize: 12 }}>{label}</p><p className="h v" style={{ fontSize: 19 }}>{val}</p></div>;

  return (
    <>
      <main className="screen" style={{ gap: 12 }}>
        <h1 className="h">История</h1>
        <div className="grid3">
          {stat(MON_NOM[now.getMonth()], `${thisM} трен.`)}
          {stat(MON_NOM[(now.getMonth() + 11) % 12], `${prevM} трен.`)}
          {stat('Без пропусков', `${streak} ${plural(streak, ['неделя', 'недели', 'недель'])}`)}
        </div>
        {!done.length && <p className="empty">Здесь появятся завершённые тренировки</p>}
        {groups.map((g) => (
          <section key={g.k} className="col" style={{ gap: 10 }}>
            <p className="lb" style={{ marginTop: 4 }}>{g.title}</p>
            {g.items.map((w) => {
              const s = workoutStats(w, exMap);
              const r = workoutRecords(w, workouts, exMap).length;
              return (
                <a key={w.id} href={`#/done/${w.id}`} className="cd" style={{ padding: '12px 16px' }}>
                  <div className="rowb"><p className="h" style={{ margin: 0, fontSize: 19 }}>{w.name}</p><span className="m">{dayShort(w.startedAt)}</span></div>
                  <div className="rowx" style={{ marginTop: 4 }}>
                    <p className="m">{s.minutes} мин · {s.exercises} упр. · {s.sets} {plural(s.sets, ['подход', 'подхода', 'подходов'])}</p>
                    {r > 0 && <span className="badge">{r} {plural(r, ['рекорд', 'рекорда', 'рекордов'])}</span>}
                  </div>
                </a>
              );
            })}
          </section>
        ))}
      </main>
      <Nav active="history" />
    </>
  );
}
