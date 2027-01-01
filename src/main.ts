import '@fontsource/alegreya-sans/latin-400.css';
import '@fontsource/alegreya-sans/latin-500.css';
import '@fontsource/alegreya-sans/latin-700.css';
import '@fontsource/alegreya-sans/latin-ext-700.css';
import '@fontsource/inknut-antiqua/latin-400.css';
import '@fontsource/inknut-antiqua/latin-500.css';
import './ui/kit.css';
import './ui/style.css';
import './ui/full.css';
import './ui/play.css';
import './ui/practice.css';
import { forgetLost } from './app/abilities';
import { App } from './app/app';
import { browserShelf } from './app/keeping';
import { QUALITIES, type Quality } from './app/quality';
import { Strain } from './app/strain';
import { PRACTICE_KINDS, type PracticeKind } from './practice/questions';
import { whyNoMind } from './shared/gpu';
import { sorry } from './ui/sorry';
import { Headset } from './xr/headset';

const isQuality = (name: string | null): name is Quality['name'] => name !== null && name in QUALITIES;
const isPractice = (kind: string | null): kind is PracticeKind => PRACTICE_KINDS.some((known) => known === kind);

async function main(): Promise<void> {
  const root = document.getElementById('app');
  if (!root) throw new Error('The page has no place for the island.');
  const query = new URLSearchParams(location.search);
  const [wanted, practice] = [query.get('quality'), query.get('practice')];
  // Lets the headset mode be tried without owning a headset. Left out of the built site.
  if (import.meta.env.DEV && query.has('headset')) await (await import('./xr/emulate')).emulateHeadset();
  const [mindBlocked] = await Promise.all([whyNoMind(), forgetLost(browserShelf())]);
  const strain = new Strain(browserShelf('sessionStorage'));
  try {
    const app = new App(root, { quality: isQuality(wanted) ? wanted : null, strain, mindBlocked, headset: await Headset.supported(), practice: isPractice(practice) ? practice : null });
    await app.start();
    if (import.meta.env.DEV) Object.assign(window, { app });
  } catch (error) {
    console.error(error);
    root.replaceChildren(sorry(strain.recent, () => location.reload()));
  }
}

void main();
