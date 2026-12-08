import Dexie from 'dexie';
import { useLiveQuery } from 'dexie-react-hooks';

export const db = new Dexie('gym-velvet');
db.version(1).stores({
  exercises: '++id, name, group',
  templates: '++id, order',
  workouts: '++id, startedAt, endedAt',
  measurements: '++id, date',
  settings: 'key',
});

export const GROUPS = ['Грудь', 'Спина', 'Ноги', 'Ягодицы', 'Плечи', 'Руки', 'Кор'];

export const KINDS = {
  weight: { label: 'Вес × повторы', hint: 'штанга, гантели, тренажёры' },
  reps: { label: 'Только повторы', hint: 'подтягивания, отжимания, кор' },
  time: { label: 'Время', hint: 'планка, кардио' },
};

export const MEASURE_PARAMS = [
  { key: 'weight', label: 'Вес', unit: 'кг' },
  { key: 'chest', label: 'Грудь', unit: 'см' },
  { key: 'waist', label: 'Талия', unit: 'см' },
  { key: 'belly', label: 'Живот', unit: 'см' },
  { key: 'hips', label: 'Бёдра', unit: 'см' },
  { key: 'thigh', label: 'Бедро', unit: 'см' },
  { key: 'calf', label: 'Икра', unit: 'см' },
  { key: 'biceps', label: 'Бицепс', unit: 'см' },
  { key: 'shoulders', label: 'Плечи', unit: 'см' },
  { key: 'neck', label: 'Шея', unit: 'см' },
];

export const DEFAULT_SETTINGS = {
  palette: 'garnet',
  defaultRest: 90,
  weightStep: 2.5,
  measureParams: ['weight', 'chest', 'waist', 'hips', 'thigh', 'biceps'],
  measureEvery: 30,
  lastBackupAt: null,
};

const SEED = [
  // name, group, kind, perSide, rest
  ['Планка', 'Кор', 'time', false, 60],
  ['Вертикальная тяга широким хватом', 'Спина', 'weight', false, 90],
  ['Жим ногами лёжа', 'Ноги', 'weight', false, 120],
  ['Болгарские выпады с опорой', 'Ягодицы', 'weight', true, 90],
  ['Жим от груди в тренажёре', 'Грудь', 'weight', false, 90],
  ['Мёртвый жук', 'Кор', 'reps', true, 60],
  ['Румынская тяга в Смите', 'Ягодицы', 'weight', false, 120],
  ['Горизонтальная тяга узким хватом', 'Спина', 'weight', false, 90],
  ['Разведение ног в тренажёре', 'Ягодицы', 'weight', false, 60],
  ['Разведение гантелей в стороны', 'Плечи', 'weight', false, 60],
];

export async function seed() {
  await db.transaction('rw', db.exercises, db.templates, db.settings, async () => {
    for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
      if (!(await db.settings.get(key))) await db.settings.put({ key, value });
    }
    if (await db.exercises.count()) return;
    const ids = [];
    for (const [name, group, kind, perSide, rest] of SEED) {
      ids.push(await db.exercises.add({ name, group, kind, perSide, rest, step: kind === 'weight' ? 2.5 : null, note: '', archived: false, createdAt: Date.now() }));
    }
    await db.templates.add({ name: 'Тренировка А', order: 0, items: ids.slice(0, 5).map((id) => ({ exerciseId: id, sets: 3 })) });
    await db.templates.add({ name: 'Тренировка Б', order: 1, items: ids.slice(5).map((id) => ({ exerciseId: id, sets: 3 })) });
  });
  await repairImported();
}

async function resolveExercise(exercises, spec) {
  let ex = exercises.find((x) => norm(x.name) === norm(spec?.name));
  if (!ex) {
    const k = spec?.kind || 'weight';
    ex = { name: spec?.name || 'Упражнение', group: spec?.group || 'Ноги', kind: k, perSide: !!spec?.perSide, rest: 90, step: k === 'weight' ? 2.5 : null, note: '', archived: false, createdAt: Date.now() };
    ex.id = await db.exercises.add(ex);
    exercises.push(ex);
  }
  return ex;
}

// An older app version could store an "add-workouts" file as-is: entries then carry
// an `exercise` object instead of exerciseId, and sets lack `done`. Fix such workouts.
async function repairImported() {
  await db.transaction('rw', db.exercises, db.templates, db.workouts, async () => {
    const all = await db.workouts.toArray();
    const broken = all.filter((w) => (w.entries || []).some((e) => e.exerciseId == null && e.exercise));
    if (!broken.length) return;
    const exercises = await db.exercises.toArray();
    const templates = await db.templates.toArray();
    for (const w of broken) {
      const entries = [];
      for (const e of w.entries) {
        if (e.exerciseId != null) { entries.push(e); continue; }
        const ex = await resolveExercise(exercises, e.exercise);
        entries.push({ exerciseId: ex.id, sets: (e.sets || []).map((s) => ({ w: s.w ?? null, r: s.r ?? null, t: s.t ?? null, done: true, doneAt: w.startedAt })) });
      }
      const t = templates.find((x) => norm(x.name) === norm(w.templateName || w.name));
      await db.workouts.put({ id: w.id, templateId: t ? t.id : null, name: w.name, startedAt: w.startedAt, endedAt: w.endedAt || w.startedAt + 3600000, note: w.note || '', entries, restEndsAt: null, restTotal: null });
    }
  });
}

export function useSettings() {
  const rows = useLiveQuery(() => db.settings.toArray(), []);
  if (!rows) return null;
  const s = { ...DEFAULT_SETTINGS };
  for (const r of rows) s[r.key] = r.value;
  return s;
}

export const setSetting = (key, value) => db.settings.put({ key, value });

export function useExercises() {
  return useLiveQuery(() => db.exercises.toArray(), []);
}

export function useExerciseMap() {
  const list = useExercises();
  if (!list) return null;
  return Object.fromEntries(list.map((e) => [e.id, e]));
}

export function useWorkouts() {
  return useLiveQuery(() => db.workouts.orderBy('startedAt').toArray(), []);
}

export function useTemplates() {
  return useLiveQuery(() => db.templates.orderBy('order').toArray(), []);
}

export async function getActiveWorkout() {
  const all = await db.workouts.toArray();
  return all.find((w) => !w.endedAt && !w.editing) || null;
}

export async function startWorkout(templateId) {
  const active = await getActiveWorkout();
  if (active) return active.id;
  let name = 'Свободная тренировка';
  let entries = [];
  if (templateId) {
    const t = await db.templates.get(templateId);
    name = t.name;
    entries = t.items.map((it) => ({ exerciseId: it.exerciseId, sets: Array.from({ length: it.sets || 3 }, () => emptySet()) }));
  }
  return db.workouts.add({ templateId: templateId || null, name, startedAt: Date.now(), endedAt: null, note: '', entries, restEndsAt: null, restTotal: null });
}

export const emptySet = () => ({ w: null, r: null, t: null, done: false });

export async function exportAll() {
  const [exercises, templates, workouts, measurements, settings] = await Promise.all([
    db.exercises.toArray(), db.templates.toArray(), db.workouts.toArray(), db.measurements.toArray(), db.settings.toArray(),
  ]);
  return { app: 'gym-velvet', version: 1, exportedAt: new Date().toISOString(), exercises, templates, workouts, measurements, settings };
}

const norm = (s) => String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();

// Adds workouts from an "add-workouts" file without touching existing data.
// Exercises and templates are matched by name; missing exercises are created.
export async function mergeWorkouts(data) {
  let added = 0, skipped = 0;
  await db.transaction('rw', db.exercises, db.templates, db.workouts, async () => {
    const exercises = await db.exercises.toArray();
    const templates = await db.templates.toArray();
    const existing = await db.workouts.toArray();
    for (const w of data.workouts) {
      if (existing.some((x) => Math.abs(x.startedAt - w.startedAt) < 60000 && norm(x.name) === norm(w.name))) { skipped++; continue; }
      const entries = [];
      for (const e of w.entries) {
        const ex = await resolveExercise(exercises, e.exercise);
        entries.push({ exerciseId: ex.id, sets: e.sets.map((s) => ({ w: s.w ?? null, r: s.r ?? null, t: s.t ?? null, done: true, doneAt: w.startedAt })) });
      }
      const t = templates.find((x) => norm(x.name) === norm(w.templateName || w.name));
      await db.workouts.add({ templateId: t ? t.id : null, name: w.name, startedAt: w.startedAt, endedAt: w.endedAt, note: w.note || '', entries, restEndsAt: null, restTotal: null });
      added++;
    }
  });
  return { added, skipped };
}

export async function importAll(data) {
  if (!data || data.app !== 'gym-velvet' || !Array.isArray(data.workouts)) throw new Error('Это не файл бэкапа этого приложения');
  if (data.kind === 'add-workouts') return mergeWorkouts(data);
  await db.transaction('rw', db.exercises, db.templates, db.workouts, db.measurements, db.settings, async () => {
    await Promise.all([db.exercises.clear(), db.templates.clear(), db.workouts.clear(), db.measurements.clear(), db.settings.clear()]);
    await db.exercises.bulkPut(data.exercises || []);
    await db.templates.bulkPut(data.templates || []);
    await db.workouts.bulkPut(data.workouts || []);
    await db.measurements.bulkPut(data.measurements || []);
    await db.settings.bulkPut(data.settings || []);
  });
}
