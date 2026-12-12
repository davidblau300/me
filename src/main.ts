import '@fontsource/pacifico/400.css';
import '@fontsource/varela-round/400.css';
import '@fontsource/playpen-sans-hebrew/400.css';
import '@fontsource/playpen-sans-hebrew/500.css';
import '@fontsource/amatic-sc/700.css';
import '@fontsource/secular-one/400.css';
import '@fontsource/suez-one/400.css';
import '@fontsource/karantina/700.css';
import './styles.css';
import { startApp } from './app';
import { COUNTER_ENDPOINT, countLaunch, isInstalledApp } from './stats/counter';
import { requestPersistence, resolveStorage } from './storage/store';

const root = document.getElementById('app');
if (!root) throw new Error('Missing #app root element');

const storage = resolveStorage(() => window.localStorage);

startApp(root, {
  storage,
  now: () => new Date(),
  makeId: () => crypto.randomUUID(),
  confirm: (message) => window.confirm(message),
  fetch: (input, init) => window.fetch(input, init),
});
void requestPersistence();
// Counts phones and daily opens only on the published site, never while developing.
if (import.meta.env.PROD) {
  void countLaunch({ storage, now: () => new Date(), fetch: (input, init) => window.fetch(input, init), isInstalled: isInstalledApp(), endpoint: COUNTER_ENDPOINT });
}
