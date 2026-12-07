import { useEffect, useState } from 'react';
import { seed, useSettings } from './db.js';
import { applyPalette } from './util.js';
import { useRoute, Toaster, Dialogs } from './ui.jsx';
import Home from './screens/Home.jsx';
import Workout from './screens/Workout.jsx';
import Done from './screens/Done.jsx';
import Templates, { TemplateEdit } from './screens/Templates.jsx';
import Exercises, { Exercise, ExerciseEdit } from './screens/Exercises.jsx';
import History from './screens/History.jsx';
import Measures, { MeasureNew, MeasureParams } from './screens/Measures.jsx';
import More, { Appearance } from './screens/More.jsx';

export default function App() {
  const [ready, setReady] = useState(false);
  const [err, setErr] = useState(null);
  const route = useRoute();
  const settings = useSettings();

  useEffect(() => {
    seed().then(() => setReady(true)).catch((e) => setErr(String(e?.message || e)));
    navigator.storage?.persist?.().catch(() => {});
  }, []);

  useEffect(() => { if (settings) applyPalette(settings.palette); }, [settings?.palette]);

  if (err) return <div className="screen"><h1 className="h">Не удалось открыть хранилище</h1><p className="m">{err}</p></div>;
  if (!ready || !settings) return null;

  const props = { route, settings };
  let el;
  switch (route.name) {
    case 'workout': el = <Workout {...props} />; break;
    case 'done': el = <Done {...props} />; break;
    case 'templates': el = <Templates {...props} />; break;
    case 'template': el = <TemplateEdit {...props} />; break;
    case 'exercises': el = <Exercises {...props} />; break;
    case 'exercise': el = <Exercise {...props} />; break;
    case 'exercise-edit': el = <ExerciseEdit {...props} />; break;
    case 'history': el = <History {...props} />; break;
    case 'measures': el = <Measures {...props} />; break;
    case 'measure-new': el = <MeasureNew {...props} />; break;
    case 'measure-params': el = <MeasureParams {...props} />; break;
    case 'more': el = <More {...props} />; break;
    case 'appearance': el = <Appearance {...props} />; break;
    default: el = <Home {...props} />;
  }
  return <>{el}<Toaster /><Dialogs /></>;
}
