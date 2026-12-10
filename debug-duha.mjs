/**
 * Debug Duha Awal calculation
 */

import * as Astronomy from 'astronomy-engine';
import { DEFAULT_OBSERVER } from './src/core/types.ts';

const config = DEFAULT_OBSERVER;
const today = new Date();
today.setHours(0, 0, 0, 0);

const observer = new Astronomy.Observer(config.latitude, config.longitude, config.elevationM);

// Get syuruq
const yesterdayNoon = new Date(today);
yesterdayNoon.setDate(yesterdayNoon.getDate() - 1);
yesterdayNoon.setHours(12, 0, 0, 0);

const syuruq = Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, 1, new Astronomy.AstroTime(yesterdayNoon), 1);
console.log('Syuruq:', syuruq ? syuruq.date.toLocaleString() : 'null');

if (syuruq) {
  const s = syuruq.date;
  console.log('Syuruq local:', s.toLocaleString());
  
  // Get sun altitude at syuruq
  const eq = Astronomy.Equator(Astronomy.Body.Sun, new Astronomy.AstroTime(s), observer, true, true);
  const horiz = Astronomy.Horizon(new Astronomy.AstroTime(s), observer, eq.ra, eq.dec, 'normal');
  console.log('Sun altitude at syuruq:', horiz.altitude);
  
  // Search for +4° from syuruq with direction=1 (ascending)
  const search1 = Astronomy.SearchAltitude(Astronomy.Body.Sun, observer, 1, new Astronomy.AstroTime(s), 1.0, 4.0);
  console.log('Duha Awal (+4°) from syuruq dir=1:', search1 ? search1.date.toLocaleString() : 'null');
  
  // What if we search from syuruq + 1 min?
  const s1 = new Date(s.getTime() + 60*1000);
  const search2 = Astronomy.SearchAltitude(Astronomy.Body.Sun, observer, 1, new Astronomy.AstroTime(s1), 1.0, 4.0);
  console.log('Duha Awal (+4°) from syuruq+1min dir=1:', search2 ? search2.date.toLocaleString() : 'null');
  
  // What about direction=-1 (descending)?
  const search3 = Astronomy.SearchAltitude(Astronomy.Body.Sun, observer, -1, new Astronomy.AstroTime(s), 1.0, 4.0);
  console.log('Duha Awal (+4°) from syuruq dir=-1:', search3 ? search3.date.toLocaleString() : 'null');
  
  // What if we search from today noon?
  const todayNoon = new Date(today);
  todayNoon.setHours(12, 0, 0, 0);
  const search4 = Astronomy.SearchAltitude(Astronomy.Body.Sun, observer, 1, new Astronomy.AstroTime(todayNoon), 1.0, 4.0);
  console.log('Duha Awal (+4°) from today noon dir=1:', search4 ? search4.date.toLocaleString() : 'null');
  
  const search5 = Astronomy.SearchAltitude(Astronomy.Body.Sun, observer, -1, new Astronomy.AstroTime(todayNoon), 1.0, 4.0);
  console.log('Duha Awal (+4°) from today noon dir=-1:', search5 ? search5.date.toLocaleString() : 'null');
}
