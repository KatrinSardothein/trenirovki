export const PALETTES = [
  { id: 'garnet', name: 'Гранат', desc: 'исходный, вампирский', deep: '#9E1B2C', light: '#E0596B', tint: '#5A1E28', wash: '#1D0E12' },
  { id: 'emerald', name: 'Изумруд', desc: 'абсент и старое стекло', deep: '#14644C', light: '#4FBF95', tint: '#1E4A3B', wash: '#0D1A15' },
  { id: 'amethyst', name: 'Аметист', desc: 'фиолетовый бархат', deep: '#5E2A8C', light: '#B48CE6', tint: '#3E2557', wash: '#150E1C' },
  { id: 'sapphire', name: 'Сапфир', desc: 'ночное небо, холодный', deep: '#23497F', light: '#7FA8E8', tint: '#243A5A', wash: '#0D131D' },
  { id: 'brass', name: 'Латунь', desc: 'старое золото, Dark Academia', deep: '#80601F', light: '#D4AE62', tint: '#4D3D1E', wash: '#18130B' },
];

export function applyPalette(id) {
  const p = PALETTES.find((x) => x.id === id) || PALETTES[0];
  const r = document.documentElement.style;
  r.setProperty('--deep', p.deep);
  r.setProperty('--light', p.light);
  r.setProperty('--tint', p.tint);
  r.setProperty('--wash', p.wash);
}

export const fmtNum = (n) => (n == null || Number.isNaN(n) ? '' : String(Math.round(n * 100) / 100).replace('.', ','));

export function parseNum(s) {
  if (s == null) return null;
  const v = parseFloat(String(s).replace(',', '.').trim());
  return Number.isFinite(v) ? v : null;
}

export function fmtTime(sec) {
  if (sec == null) return '';
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function parseTime(s) {
  if (s == null || String(s).trim() === '') return null;
  const str = String(s).trim();
  if (str.includes(':')) {
    const [m, sec] = str.split(':');
    const v = (parseInt(m, 10) || 0) * 60 + (parseInt(sec, 10) || 0);
    return v > 0 ? v : null;
  }
  const v = parseInt(str, 10);
  return Number.isFinite(v) && v > 0 ? v : null;
}

export function plural(n, forms) {
  const a = Math.abs(n) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return forms[2];
  if (b > 1 && b < 5) return forms[1];
  if (b === 1) return forms[0];
  return forms[2];
}

const WD = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
const WD_FULL = ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'];
const MON_GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const MON_SHORT = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'нояб', 'дек'];
export const MON_NOM = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];

export const dayLong = (ts) => { const d = new Date(ts); return `${WD_FULL[d.getDay()]}, ${d.getDate()} ${MON_GEN[d.getMonth()]}`; };
export const dayShort = (ts) => { const d = new Date(ts); return `${WD[d.getDay()]}, ${d.getDate()} ${MON_SHORT[d.getMonth()]}`; };
export const dateShort = (ts) => { const d = new Date(ts); return `${d.getDate()} ${MON_SHORT[d.getMonth()]}`; };
export const dateMid = (ts) => { const d = new Date(ts); return `${d.getDate()} ${MON_GEN[d.getMonth()]}`; };
export const hhmm = (ts) => { const d = new Date(ts); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };

export function daysBetween(a, b) {
  const da = new Date(a); da.setHours(0, 0, 0, 0);
  const dbb = new Date(b); dbb.setHours(0, 0, 0, 0);
  return Math.round((dbb - da) / 86400000);
}

export function agoText(ts) {
  if (!ts) return 'ещё не было';
  const d = daysBetween(ts, Date.now());
  if (d <= 0) return 'сегодня';
  if (d === 1) return 'вчера';
  return `${d} ${plural(d, ['день', 'дня', 'дней'])} назад`;
}

export const e1rm = (w, r) => (w && r ? (r === 1 ? w : w * (1 + r / 30)) : 0);

export const doneSets = (entry) => (entry?.sets || []).filter((s) => s.done);

export function setText(kind, s) {
  if (!s) return '';
  if (kind === 'time') return fmtTime(s.t);
  if (kind === 'reps') return s.r != null ? String(s.r) : '';
  return `${fmtNum(s.w)} × ${s.r ?? ''}`;
}

export function setsText(kind, sets) {
  return sets.map((s) => setText(kind, s).replace(' × ', '×')).join(' · ');
}

// per-workout summary for one exercise
export function entryBest(kind, sets) {
  const d = sets.filter((s) => s.done);
  if (!d.length) return null;
  if (kind === 'time') return { time: Math.max(...d.map((s) => s.t || 0)) };
  if (kind === 'reps') return { reps: Math.max(...d.map((s) => s.r || 0)), total: d.reduce((a, s) => a + (s.r || 0), 0) };
  let best = d[0];
  for (const s of d) if (e1rm(s.w, s.r) > e1rm(best.w, best.r)) best = s;
  return {
    maxW: Math.max(...d.map((s) => s.w || 0)),
    e1rm: Math.max(...d.map((s) => e1rm(s.w, s.r))),
    bestSet: best,
    volume: d.reduce((a, s) => a + (s.w || 0) * (s.r || 0), 0),
  };
}

// chronological history of an exercise across finished workouts
export function exerciseHistory(exId, workouts) {
  const out = [];
  for (const w of workouts) {
    if (!w.endedAt) continue;
    const entry = w.entries.find((e) => e.exerciseId === exId);
    if (!entry) continue;
    const sets = doneSets(entry);
    if (sets.length) out.push({ workoutId: w.id, date: w.startedAt, sets });
  }
  return out.sort((a, b) => a.date - b.date);
}

export function lastSets(exId, workouts, excludeId) {
  let best = null;
  for (const w of workouts) {
    if (w.id === excludeId || !w.endedAt) continue;
    const entry = w.entries.find((e) => e.exerciseId === exId);
    if (!entry || !doneSets(entry).length) continue;
    if (!best || w.startedAt > best.date) best = { date: w.startedAt, sets: doneSets(entry) };
  }
  return best;
}

export function workoutStats(w, exMap) {
  let sets = 0, volume = 0, exercises = 0;
  for (const e of w.entries) {
    const d = doneSets(e);
    if (d.length) exercises++;
    sets += d.length;
    if (exMap?.[e.exerciseId]?.kind === 'weight') volume += d.reduce((a, s) => a + (s.w || 0) * (s.r || 0), 0);
  }
  const minutes = Math.max(1, Math.round(((w.endedAt || Date.now()) - w.startedAt) / 60000));
  return { sets, volume, exercises, minutes };
}

// records set in workout w compared with everything before it
export function workoutRecords(w, workouts, exMap) {
  const recs = [];
  for (const e of w.entries) {
    const ex = exMap?.[e.exerciseId];
    if (!ex) continue;
    const cur = entryBest(ex.kind, e.sets);
    if (!cur) continue;
    const prev = exerciseHistory(ex.id, workouts.filter((x) => x.startedAt < w.startedAt && x.id !== w.id));
    if (!prev.length) continue;
    const bests = prev.map((p) => entryBest(ex.kind, p.sets));
    if (ex.kind === 'weight') {
      const pE = Math.max(...bests.map((b) => b.e1rm));
      const pW = Math.max(...bests.map((b) => b.maxW));
      if (cur.e1rm > pE + 0.01 || cur.maxW > pW) {
        recs.push({ ex, value: setText('weight', cur.bestSet), detail: cur.e1rm > pE + 0.01 ? `расчётный максимум: ${fmtNum(Math.round(pE * 10) / 10)} → ${fmtNum(Math.round(cur.e1rm * 10) / 10)} кг` : `новый максимальный вес: ${fmtNum(cur.maxW)} кг` });
      }
    } else if (ex.kind === 'reps') {
      const p = Math.max(...bests.map((b) => b.reps));
      if (cur.reps > p) recs.push({ ex, value: `${cur.reps} ${plural(cur.reps, ['раз', 'раза', 'раз'])}`, detail: `было ${p}` });
    } else {
      const p = Math.max(...bests.map((b) => b.time));
      if (cur.time > p) recs.push({ ex, value: fmtTime(cur.time), detail: `было ${fmtTime(p)}` });
    }
  }
  return recs;
}

export function fmtVolume(v) {
  return `${Math.round(v).toLocaleString('ru-RU')} кг`;
}

export function weekStreak(workouts) {
  const weeks = new Set();
  const weekKey = (ts) => { const d = new Date(ts); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); };
  for (const w of workouts) if (w.endedAt) weeks.add(weekKey(w.startedAt));
  let k = weekKey(Date.now());
  let n = 0;
  if (!weeks.has(k)) k = weekKey(k - 3 * 86400000); // current week may still be empty
  while (weeks.has(k)) { n++; k = weekKey(k - 3 * 86400000); }
  return n;
}

// Text for "Разбор от Claude": the workout, recent history of each exercise and the note.
export function coachPrompt(w, workouts, exMap, note) {
  const st = workoutStats(w, exMap);
  const recs = workoutRecords(w, workouts, exMap);
  const before = workouts.filter((x) => x.endedAt && x.id !== w.id && x.startedAt < w.startedAt);
  const kindTxt = { weight: 'вес × повторы, кг', reps: 'повторы', time: 'время, мин:сек' };
  const lines = [];
  lines.push('Ты мой тренер по силовым. Оцени тренировку из моего трекера.');
  lines.push('');
  lines.push(`Тренировка: ${w.name}, ${dayLong(w.startedAt).toLowerCase()}, ${hhmm(w.startedAt)}–${hhmm(w.endedAt || Date.now())} (${st.minutes} мин).`);
  lines.push(`Мой комментарий: ${(note || '').trim() || 'нет'}`);
  lines.push('');
  lines.push('Упражнения:');
  let n = 0;
  for (const e of w.entries) {
    const ex = exMap[e.exerciseId];
    const sets = doneSets(e);
    if (!ex || !sets.length) continue;
    n++;
    lines.push(`${n}. ${ex.name} (${ex.group}; ${kindTxt[ex.kind]}${ex.perSide ? '; на каждую сторону' : ''}): ${setsText(ex.kind, sets)}`);
    const hist = exerciseHistory(ex.id, before).slice(-3).reverse();
    if (hist.length) lines.push(`   Прошлые разы: ${hist.map((h) => `${dateShort(h.date)}: ${setsText(ex.kind, h.sets)}`).join('; ')}`);
    else lines.push('   Раньше не делала.');
  }
  lines.push('');
  lines.push(`Итого: ${st.exercises} упр., ${st.sets} ${plural(st.sets, ['подход', 'подхода', 'подходов'])}${st.volume ? `, объём ${Math.round(st.volume)} кг` : ''}.`);
  const prevSame = [...before].reverse().find((x) => w.templateId && x.templateId === w.templateId);
  if (prevSame) {
    const ps = workoutStats(prevSame, exMap);
    lines.push(`Прошлая такая же тренировка (${dateShort(prevSame.startedAt)}): ${ps.sets} ${plural(ps.sets, ['подход', 'подхода', 'подходов'])}${ps.volume ? `, объём ${Math.round(ps.volume)} кг` : ''}.`);
  }
  if (recs.length) lines.push(`Новые рекорды: ${recs.map((r) => `${r.ex.name} — ${r.value}`).join('; ')}.`);
  lines.push('');
  lines.push('Ответь коротко, по-русски, до 150 слов, без воды:');
  lines.push('1) общая оценка в 1–2 предложениях;');
  lines.push('2) где прогресс, где застой или откат;');
  lines.push('3) как учесть мой комментарий;');
  lines.push('4) что конкретно сделать в следующий раз: веса и повторы по упражнениям.');
  return lines.join('\n');
}
