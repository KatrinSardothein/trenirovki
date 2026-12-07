import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, MEASURE_PARAMS, setSetting } from '../db.js';
import { fmtNum, parseNum, dateShort, dateMid, daysBetween, agoText, plural } from '../util.js';
import { go, Nav, LineChart, toast, Check, ask } from '../ui.jsx';

const useMeasures = () => useLiveQuery(() => db.measurements.orderBy('date').toArray(), []);

export default function Measures({ settings }) {
  const list = useMeasures();
  const [param, setParam] = useState(null);
  if (!list) return null;
  const params = MEASURE_PARAMS.filter((p) => settings.measureParams.includes(p.key));
  const sel = param || params[0]?.key;
  const selP = MEASURE_PARAMS.find((p) => p.key === sel);
  const last = list[list.length - 1];
  const prev = list[list.length - 2];
  const age = last ? daysBetween(last.date, Date.now()) : null;
  const due = !last || age >= settings.measureEvery;
  const points = list.filter((m) => m.values?.[sel] != null).map((m) => ({ label: dateShort(m.date), y: m.values[sel] }));
  const diff = (a, b) => { if (a == null || b == null) return ''; const d = Math.round((a - b) * 10) / 10; return d === 0 ? '0' : (d > 0 ? '+' : '−') + fmtNum(Math.abs(d)); };
  const cols = prev ? '1.5fr 1fr 1fr 0.8fr' : '1.5fr 1fr';

  return (
    <>
      <main className="screen" style={{ gap: 12 }}>
        <div className="rowx"><h1 className="h">Замеры</h1><a href="#/measure-new" className="gb pr">+ Замер</a></div>
        {due ? (
          <a href="#/measure-new" className="cd hl"><p className="h" style={{ margin: 0, fontSize: 17 }}>{last ? 'Пора обновить' : 'Первый замер'}</p><p className="m" style={{ marginTop: 2 }}>{last ? `Последний замер — ${dateMid(last.date)}, ${agoText(last.date)}` : 'Вес и обхваты. Дальше — раз в месяц, приложение напомнит.'}</p></a>
        ) : (
          <p className="m">Следующий замер через {settings.measureEvery - age} {plural(settings.measureEvery - age, ['день', 'дня', 'дней'])}</p>
        )}

        {list.length > 0 && (
          <>
            <div className="cd">
              <div className="rowb"><p className="h" style={{ margin: 0, fontSize: 18 }}>{selP?.label}</p>{points.length > 0 && <p className="m">{fmtNum(points[points.length - 1].y)} {selP?.unit}{points.length > 1 ? ` · ${diff(points[points.length - 1].y, points[points.length - 2].y)} с прошлого` : ''}</p>}</div>
              <LineChart points={points} fmt={(v) => `${fmtNum(v)} ${selP?.unit}`} ariaLabel={`График: ${selP?.label}`} />
            </div>
            <div className="chips">{params.map((p) => <button key={p.key} className={'ch' + (sel === p.key ? ' on' : '')} onClick={() => setParam(p.key)}>{p.label}</button>)}</div>
            <div className="cd" style={{ padding: '4px 0' }}>
              <div style={{ display: 'grid', gridTemplateColumns: cols, padding: '8px 16px' }}>
                <span className="lb">Параметр</span><span className="lb">{dateShort(last.date)}</span>
                {prev && <><span className="lb">{dateShort(prev.date)}</span><span className="lb">±</span></>}
              </div>
              {params.map((p) => (
                <div key={p.key} style={{ display: 'grid', gridTemplateColumns: cols, alignItems: 'center', padding: '9px 16px', borderTop: '1px solid var(--sep)', fontSize: 14 }}>
                  <span>{p.label}, {p.unit}</span><span className="h" style={{ fontSize: 15 }}>{fmtNum(last.values?.[p.key]) || '—'}</span>
                  {prev && <><span className="m">{fmtNum(prev.values?.[p.key]) || '—'}</span><span className="soft">{diff(last.values?.[p.key], prev.values?.[p.key])}</span></>}
                </div>
              ))}
            </div>
            <p className="lb" style={{ marginTop: 4 }}>Все замеры</p>
            <div className="cd tight">
              {[...list].reverse().map((m) => (
                <a key={m.id} href={`#/measure-new?id=${m.id}`} className="li"><span className="h" style={{ fontSize: 15 }}>{dateMid(m.date)}</span><span className="m">{Object.values(m.values || {}).filter((v) => v != null).length} парам. ›</span></a>
              ))}
            </div>
          </>
        )}
      </main>
      <Nav active="measures" />
    </>
  );
}

const toInputDate = (ts) => { const d = new Date(ts); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

export function MeasureNew({ route, settings }) {
  const editId = route.query.id ? Number(route.query.id) : null;
  const list = useMeasures();
  const [vals, setVals] = useState(null);
  const [date, setDate] = useState(null);
  if (!list) return null;
  const editing = editId ? list.find((m) => m.id === editId) : null;
  if (vals === null) {
    setVals(Object.fromEntries(Object.entries(editing?.values || {}).map(([k, v]) => [k, fmtNum(v)])));
    setDate(toInputDate(editing?.date || Date.now()));
    return null;
  }
  const before = list.filter((m) => m.id !== editId && (!editing || m.date < editing.date));
  const prev = before[before.length - 1];
  const params = MEASURE_PARAMS.filter((p) => settings.measureParams.includes(p.key) || editing?.values?.[p.key] != null);

  const saveIt = async () => {
    const values = {};
    for (const p of params) { const v = parseNum(vals[p.key]); if (v != null) values[p.key] = v; }
    if (!Object.keys(values).length) { toast('Заполни хотя бы одно поле'); return; }
    const [y, mo, d] = date.split('-').map(Number);
    const ts = new Date(y, mo - 1, d, 12).getTime();
    if (editing) await db.measurements.put({ ...editing, date: ts, values });
    else await db.measurements.add({ date: ts, values });
    go('measures');
  };
  const remove = async () => {
    if (!(await ask('Удалить этот замер?'))) return;
    await db.measurements.delete(editId);
    go('measures');
  };

  return (
    <main className="screen nonav">
      <div className="rowx"><a href="#/measures" className="link" style={{ width: 70 }}>Отмена</a><p className="lb">{editing ? 'Замер' : 'Новый замер'}</p><span style={{ width: 70 }} /></div>
      <div>
        <input type="date" className="fld h" aria-label="Дата замера" value={date} onChange={(e) => setDate(e.target.value)} style={{ fontSize: 22, minHeight: 52 }} />
        <p className="m" style={{ marginTop: 6 }}>{prev ? `Прошлый замер — ${dateMid(prev.date)}` : 'Это первый замер'}</p>
      </div>
      <div className="cd" style={{ padding: '4px 0' }}>
        {params.map((p) => (
          <label key={p.key} className="li" style={{ padding: '8px 16px' }}>
            <span style={{ flex: 1 }}><span style={{ display: 'block', fontSize: 16 }}>{p.label}</span>{prev?.values?.[p.key] != null && <span className="m" style={{ display: 'block' }}>было {fmtNum(prev.values[p.key])} {p.unit}</span>}</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <input className="in" inputMode="decimal" style={{ width: 88, minHeight: 44 }} value={vals[p.key] ?? ''} placeholder={fmtNum(prev?.values?.[p.key])} onChange={(e) => setVals((v) => ({ ...v, [p.key]: e.target.value }))} />
              <span className="m" style={{ width: 22 }}>{p.unit}</span>
            </span>
          </label>
        ))}
      </div>
      <p className="m center" style={{ lineHeight: 1.5 }}>Пустые поля можно пропустить — сохранится то, что заполнено</p>
      <button className="gb pr big wide" onClick={saveIt}>{editing ? 'Сохранить' : 'Сохранить замер'}</button>
      {editing && <button className="link center" onClick={remove}>Удалить замер</button>}
    </main>
  );
}

export function MeasureParams({ settings }) {
  const toggle = (k) => {
    const cur = settings.measureParams;
    setSetting('measureParams', cur.includes(k) ? cur.filter((x) => x !== k) : MEASURE_PARAMS.map((p) => p.key).filter((x) => x === k || cur.includes(x)));
  };
  return (
    <>
      <main className="screen">
        <a href="#/more" className="link" style={{ alignSelf: 'flex-start' }}>← Ещё</a>
        <h1 className="h">Что измеряем</h1>
        <div className="cd tight">
          {MEASURE_PARAMS.map((p) => {
            const on = settings.measureParams.includes(p.key);
            return (
              <button key={p.key} className="li" aria-pressed={on} onClick={() => toggle(p.key)}>
                <span>{p.label}<span className="m"> · {p.unit}</span></span>
                <span className={'ck' + (on ? ' on' : '')} style={{ width: 32, height: 32, borderRadius: 10 }}>{on && <Check size={16} />}</span>
              </button>
            );
          })}
        </div>
        <p className="lb" style={{ marginTop: 4 }}>Напоминать о замерах</p>
        <div className="chips wrap">
          {[14, 30, 60].map((d) => <button key={d} className={'ch' + (settings.measureEvery === d ? ' on' : '')} onClick={() => setSetting('measureEvery', d)}>раз в {d} {plural(d, ['день', 'дня', 'дней'])}</button>)}
        </div>
      </main>
      <Nav active="more" />
    </>
  );
}
