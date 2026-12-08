import { useEffect, useRef, useState } from 'react';
import { exportAll, importAll, mergeWorkouts, setSetting, useTemplates } from '../db.js';
import { PALETTES, agoText, dateMid, fmtNum, fmtTime, plural } from '../util.js';
import { Nav, toast, Check, Ring, ask } from '../ui.jsx';

async function doExport() {
  const data = await exportAll();
  const name = `trenirovki-backup-${new Date().toISOString().slice(0, 10)}.json`;
  const file = new File([JSON.stringify(data)], name, { type: 'application/json' });
  try {
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: 'Бэкап тренировок' });
    } else {
      const url = URL.createObjectURL(file);
      const a = document.createElement('a');
      a.href = url; a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    }
    await setSetting('lastBackupAt', Date.now());
    toast('Бэкап готов');
  } catch (e) {
    if (e?.name !== 'AbortError') toast('Не получилось: ' + (e?.message || e));
  }
}

export default function More({ settings }) {
  const templates = useTemplates();
  const fileRef = useRef(null);
  const [persisted, setPersisted] = useState(null);
  const standalone = window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone;
  useEffect(() => { navigator.storage?.persisted?.().then(setPersisted).catch(() => {}); }, []);

  const onImport = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      const n = data.workouts?.length || 0;
      if (data?.app === 'gym-velvet' && data.kind === 'add-workouts') {
        if (!(await ask(`Добавить ${n} ${plural(n, ['тренировку', 'тренировки', 'тренировок'])} из файла? Твои данные останутся как есть.`, { ok: 'Добавить' }))) return;
        const r = await mergeWorkouts(data);
        toast(r.added ? `Добавлено: ${r.added}` + (r.skipped ? `, уже были: ${r.skipped}` : '') : 'Эти тренировки уже есть');
        return;
      }
      if (!(await ask(`В файле ${n} ${plural(n, ['тренировка', 'тренировки', 'тренировок'])}. Заменить текущие данные данными из файла?`))) return;
      await importAll(data);
      toast('Данные восстановлены');
    } catch (err) {
      toast('Не получилось: ' + (err?.message || err));
    }
  };
  const pal = PALETTES.find((p) => p.id === settings.palette) || PALETTES[0];

  return (
    <>
      <main className="screen" style={{ gap: 10 }}>
        <h1 className="h">Ещё</h1>
        {!standalone && (
          <div className="cd hl"><p className="h" style={{ margin: 0, fontSize: 17 }}>Установи на телефон</p><p className="m" style={{ marginTop: 4, lineHeight: 1.5 }}>В Safari нажми «Поделиться» → «На экран „Домой“». Так приложение откроется на весь экран, будет работать без интернета, а данные будут под защитой.</p></div>
        )}
        <p className="lb" style={{ marginTop: 4 }}>Данные</p>
        <div className="cd col">
          <div><p style={{ margin: 0, fontSize: 16 }}>Резервная копия</p><p className="m" style={{ marginTop: 2 }}>{settings.lastBackupAt ? `Последняя: ${dateMid(settings.lastBackupAt)}, ${agoText(settings.lastBackupAt)}` : 'Ещё ни одной'}</p></div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="gb pr" style={{ flex: 1 }} onClick={doExport}>Экспорт в файл</button>
            <button className="gb" style={{ flex: 1 }} onClick={() => fileRef.current?.click()}>Импорт</button>
            <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={onImport} />
          </div>
          <p className="m" style={{ fontSize: 12, lineHeight: 1.5 }}>Всё хранится только на этом телефоне. Сохраняй файл в «Файлы» → iCloud Drive: с ним данные можно вернуть на любом устройстве.{persisted === true ? ' Хранилище защищено от автоочистки.' : ''}</p>
        </div>

        <p className="lb" style={{ marginTop: 4 }}>Тренировки</p>
        <div className="cd tight">
          <a className="li" href="#/templates"><span>Шаблоны тренировок</span><span className="m">{templates?.length ?? ''} ›</span></a>
          <div className="li" style={{ flexWrap: 'wrap' }}><span>Отдых для новых упражнений</span>
            <div className="chips wrap">{[60, 90, 120, 180].map((s) => <button key={s} className={'ch' + (settings.defaultRest === s ? ' on' : '')} style={{ minHeight: 32 }} onClick={() => setSetting('defaultRest', s)}>{fmtTime(s)}</button>)}</div>
          </div>
          <div className="li" style={{ flexWrap: 'wrap' }}><span>Шаг веса для новых</span>
            <div className="chips wrap">{[1, 2, 2.5, 5].map((s) => <button key={s} className={'ch' + (settings.weightStep === s ? ' on' : '')} style={{ minHeight: 32 }} onClick={() => setSetting('weightStep', s)}>{fmtNum(s)} кг</button>)}</div>
          </div>
        </div>

        <p className="lb" style={{ marginTop: 4 }}>Оформление</p>
        <div className="cd tight">
          <a className="li" href="#/appearance"><span>Акцентный цвет</span><span className="m" style={{ display: 'flex', alignItems: 'center', gap: 8 }}><span style={{ width: 14, height: 14, borderRadius: '50%', background: pal.deep }} />{pal.name} ›</span></a>
        </div>

        <p className="lb" style={{ marginTop: 4 }}>Замеры</p>
        <div className="cd tight">
          <a className="li" href="#/measure-params"><span>Что измеряем и напоминания</span><span className="m">{settings.measureParams.length} · раз в {settings.measureEvery} дн. ›</span></a>
        </div>
        <div className="center" style={{ marginTop: 14 }}>
          <p className="m" style={{ fontSize: 12 }}>Версия от {__APP_BUILT__}</p>
          <button className="link" style={{ fontSize: 13 }} onClick={async () => { toast('Проверяю обновления…'); try { await window.__swReg?.update(); } catch { /* offline */ } setTimeout(() => window.location.reload(), 1500); }}>Проверить обновления</button>
        </div>
      </main>
      <Nav active="more" />
    </>
  );
}

export function Appearance({ settings }) {
  const cur = settings.palette;
  return (
    <>
      <main className="screen" style={{ gap: 10 }}>
        <a href="#/more" className="link" style={{ alignSelf: 'flex-start' }}>← Ещё</a>
        <h1 className="h">Оформление</h1>
        <div className="cd rowx" style={{ justifyContent: 'flex-start', gap: 12 }}>
          <span className="gb pr">Начать</span>
          <Ring frac={0.75} size={40} label="Пример таймера" />
          <span className="ck on"><Check /></span>
          <span className="h ac" style={{ fontSize: 17 }}>62,5 × 10</span>
        </div>
        <p className="lb" style={{ marginTop: 4 }}>Акцентный цвет</p>
        {PALETTES.map((p) => {
          const on = p.id === cur;
          return (
            <button key={p.id} aria-pressed={on} onClick={() => setSetting('palette', p.id)} className="cd rowx" style={{ justifyContent: 'flex-start', gap: 12, padding: '9px 14px', minHeight: 60, borderColor: on ? p.light : undefined, background: on ? p.wash : undefined }}>
              <span style={{ display: 'flex', flex: 'none' }}>
                <span style={{ width: 26, height: 26, borderRadius: '50%', background: p.deep, border: '2px solid var(--bg)' }} />
                <span style={{ width: 26, height: 26, borderRadius: '50%', background: p.light, border: '2px solid var(--bg)', marginLeft: -9 }} />
              </span>
              <span style={{ flex: 1 }}><span className="h" style={{ display: 'block', fontSize: 18 }}>{p.name}</span><span className="m" style={{ display: 'block' }}>{p.desc}</span></span>
              {on && <span style={{ color: p.light, display: 'flex' }}><Check /></span>}
            </button>
          );
        })}
        <p className="m" style={{ lineHeight: 1.5 }}>Фон и текст не меняются. Акцент красит кнопки, отметки подходов, таймер и графики.</p>
      </main>
      <Nav active="more" />
    </>
  );
}
