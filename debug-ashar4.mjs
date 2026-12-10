/**
 * Debug Ashar - search from yesterday noon for today's transit
 */

import * as Astronomy from 'astronomy-engine';
import { DEFAULT_OBSERVER } from './src/core/types.ts';

const config = DEFAULT_OBSERVER;
const today = new Date();
today.setHours(0, 0, 0, 0);

const observer = new Astronomy.Observer(config.latitude, config.longitude, config.elevationM);

// Get YESTERDAY's noon
const yesterdayNoon = new Date(today);
yesterdayNoon.setDate(yesterdayNoon.getDate() - 1);
yesterdayNoon.setHours(12, 0, 0, 0);
console.log('Search from yesterday noon:', yesterdayNoon.toLocaleString());

const transit = Astronomy.SearchHourAngle(Astronomy.Body.Sun, observer, 0, new Astronomy.AstroTime(yesterdayNoon));
console.log('Transit:', transit ? transit.time.date : 'null');

if (transit) {
  const t = transit.time.date;
  console.log('Transit local:', t.toLocaleString());
  
  // Get sun altitude at transit
  const eq = Astronomy.Equator(Astronomy.Body.Sun, new Astronomy.AstroTime(t), observer, true, true);
  const horiz = Astronomy.Horizon(new Astronomy.AstroTime(t), observer, eq.ra, eq.dec, 'normal');
  console.log('Sun altitude at transit:', horiz.altitude);
  
  // Calculate target altitude for Ashar
  const noonAltitude = horiz.altitude;
  const noonShadowFactor = Math.tan((90 - noonAltitude) * Math.PI / 180);
  const targetShadowFactor = 1 + noonShadowFactor;
  const targetAltitude = 90 - Math.atan(targetShadowFactor) * 180 / Math.PI;
  console.log('Target Ashar altitude:', targetAltitude);
  
  // Search from transit + small offset
  const t5 = new Date(t.getTime() + 5*60*1000);
  const search = Astronomy.SearchAltitude(Astronomy.Body.Sun, observer, -1, new Astronomy.AstroTime(t5), 1.0, targetAltitude);
  console.log('Ashar from transit+5min:', search ? search.date : 'null');
  if (search) console.log('Ashar local:', search.date.toLocaleString());
}
