/**
 * Debug date handling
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
console.log('Syuruq date:', syuruq ? syuruq.date : 'null');
console.log('Syuruq getTime:', syuruq ? syuruq.date.getTime() : 'null');
console.log('Syuruq toISOString:', syuruq ? syuruq.date.toISOString() : 'null');
console.log('Syuruq toLocaleString:', syuruq ? syuruq.date.toLocaleString() : 'null');
console.log('Syuruq timezoneOffset:', syuruq ? syuruq.date.getTimezoneOffset() : 'null');

// Test toUtcDate function
function toUtcDate(localDate) {
  return new Date(localDate.getTime() - localDate.getTimezoneOffset() * 60000);
}

if (syuruq) {
  const utcDate = toUtcDate(syuruq.date);
  console.log('\nAfter toUtcDate:');
  console.log('utcDate getTime:', utcDate.getTime());
  console.log('utcDate toISOString:', utcDate.toISOString());
  console.log('utcDate toLocaleString:', utcDate.toLocaleString());
  
  // What AstroTime sees
  const astro1 = new Astronomy.AstroTime(syuruq.date);
  console.log('\nAstroTime from syuruq.date:');
  console.log('ut:', astro1.ut);
  console.log('date:', astro1.date);
  
  const astro2 = new Astronomy.AstroTime(utcDate);
  console.log('\nAstroTime from utcDate:');
  console.log('ut:', astro2.ut);
  console.log('date:', astro2.date);
}
