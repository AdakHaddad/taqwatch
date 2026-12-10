/**
 * Debug Ashar calculation
 */

import * as Astronomy from 'astronomy-engine';
import { DEFAULT_OBSERVER } from './src/core/types.ts';

const config = DEFAULT_OBSERVER;
const today = new Date();
today.setHours(0, 0, 0, 0);

const observer = new Astronomy.Observer(config.latitude, config.longitude, config.elevationM);

// Get transit
const transitTime = new Date(today);
transitTime.setHours(12, 0, 0, 0);
const astroTime = new Astronomy.AstroTime(transitTime);
const transit = Astronomy.SearchHourAngle(Astronomy.Body.Sun, observer, 0, astroTime);
console.log('Transit:', transit ? transit.time.date : 'null');

// Get sun position at transit
if (transit) {
  const t = transit.time.date;
  const eq = Astronomy.Equator(Astronomy.Body.Sun, new Astronomy.AstroTime(t), observer, true, true);
  const horiz = Astronomy.Horizon(new Astronomy.AstroTime(t), observer, eq.ra, eq.dec, 'normal');
  console.log('Sun at transit - altitude:', horiz.altitude, 'azimuth:', horiz.azimuth);
  
  // Calculate target altitude for Ashar
  const noonAltitude = horiz.altitude;
  const noonShadowFactor = Math.tan((90 - noonAltitude) * Math.PI / 180);
  console.log('Noon shadow factor (cot):', noonShadowFactor);
  
  const targetShadowFactor = 1 + noonShadowFactor;
  const targetAltitude = 90 - Math.atan(targetShadowFactor) * 180 / Math.PI;
  console.log('Target altitude for Ashar:', targetAltitude);
  
  // Search for this altitude after transit
  const search = Astronomy.SearchAltitude(Astronomy.Body.Sun, observer, -1, new Astronomy.AstroTime(t), 1.0, targetAltitude);
  console.log('Ashar search result:', search ? search.date : 'null');
  
  // Also check what happens if we search from transit + 1 hour
  const laterTime = new Date(t.getTime() + 3600000);
  const search2 = Astronomy.SearchAltitude(Astronomy.Body.Sun, observer, -1, new Astronomy.AstroTime(laterTime), 1.0, targetAltitude);
  console.log('Ashar search from +1h:', search2 ? search2.date : 'null');
}
