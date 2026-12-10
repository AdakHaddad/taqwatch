/**
 * Debug Ashar - test searching from after transit
 */

import * as Astronomy from 'astronomy-engine';
import { DEFAULT_OBSERVER } from './src/core/types.ts';

const config = DEFAULT_OBSERVER;
const today = new Date();
today.setHours(0, 0, 0, 0);

const observer = new Astronomy.Observer(config.latitude, config.longitude, config.elevationM);

// Get today's transit
const todayNoon = new Date(today);
todayNoon.setHours(12, 0, 0, 0);
const transit = Astronomy.SearchHourAngle(Astronomy.Body.Sun, observer, 0, new Astronomy.AstroTime(todayNoon));
console.log('Today transit:', transit ? transit.time.date : 'null');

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
  
  // Search from transit
  const search1 = Astronomy.SearchAltitude(Astronomy.Body.Sun, observer, -1, new Astronomy.AstroTime(t), 1.0, targetAltitude);
  console.log('Ashar from transit:', search1 ? search1.date : 'null');
  
  // Search from transit + 5 minutes
  const t5 = new Date(t.getTime() + 5*60*1000);
  const search2 = Astronomy.SearchAltitude(Astronomy.Body.Sun, observer, -1, new Astronomy.AstroTime(t5), 1.0, targetAltitude);
  console.log('Ashar from transit+5min:', search2 ? search2.date : 'null');
  
  // Search from transit + 1 hour
  const t1h = new Date(t.getTime() + 60*60*1000);
  const search3 = Astronomy.SearchAltitude(Astronomy.Body.Sun, observer, -1, new Astronomy.AstroTime(t1h), 1.0, targetAltitude);
  console.log('Ashar from transit+1h:', search3 ? search3.date : 'null');
  
  // Search from transit + 2 hours
  const t2h = new Date(t.getTime() + 2*60*60*1000);
  const search4 = Astronomy.SearchAltitude(Astronomy.Body.Sun, observer, -1, new Astronomy.AstroTime(t2h), 1.0, targetAltitude);
  console.log('Ashar from transit+2h:', search4 ? search4.date : 'null');
  
  // Search from transit + 3 hours
  const t3h = new Date(t.getTime() + 3*60*60*1000);
  const search5 = Astronomy.SearchAltitude(Astronomy.Body.Sun, observer, -1, new Astronomy.AstroTime(t3h), 1.0, targetAltitude);
  console.log('Ashar from transit+3h:', search5 ? search5.date : 'null');
  
  // Also try search from today 3pm (afternoon)
  const today3pm = new Date(today);
  today3pm.setHours(15, 0, 0, 0);
  const search6 = Astronomy.SearchAltitude(Astronomy.Body.Sun, observer, -1, new Astronomy.AstroTime(today3pm), 1.0, targetAltitude);
  console.log('Ashar from 3pm:', search6 ? search6.date : 'null');
  
  // Try search from today 2pm
  const today2pm = new Date(today);
  today2pm.setHours(14, 0, 0, 0);
  const search7 = Astronomy.SearchAltitude(Astronomy.Body.Sun, observer, -1, new Astronomy.AstroTime(today2pm), 1.0, targetAltitude);
  console.log('Ashar from 2pm:', search7 ? search7.date : 'null');
  
  // What about +1 for direction?
  const search8 = Astronomy.SearchAltitude(Astronomy.Body.Sun, observer, 1, new Astronomy.AstroTime(t), 1.0, targetAltitude);
  console.log('Ashar from transit dir=+1:', search8 ? search8.date : 'null');
}
