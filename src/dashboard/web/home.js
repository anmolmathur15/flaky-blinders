import { byId, useRun } from './core.js';
import { setUpFilm, showFilm } from './film.js';

useRun(JSON.parse(byId('run-data').textContent));
setUpFilm();
showFilm();
