/**
 * Debug Ashar calculation in detail
 */

import * as Astronomy from 'astronomy-engine';
import { DEFAULT_OBSERVER } from './src/core/types.ts';

const config = DEFAULT_OBSERVER;
const today = new Date();
today.setHours(0, 0, 0, 0);

const observer = new Astronomy.Observer(config.latitude, config.longitude, config.elevationM);

// Get transit - search from today midnight
const todayMidnight = new Date(today);
const transit = Astronomy.SearchHourAngle(Astronomy.Body.Sun, observer, 0, new Astronomy.AstroTime(todayMidnight));
console.log('Transit from midnight:', transit ? transit.time.date : 'null');

// Get transit - search from today noon
const todayNoon = new Date(today);
todayNoon.setHours(12, 0, 0, 0);
const transit2 = Astronomy.SearchHourAngle(Astronomy.Body.Sun, observer, 0, new Astronomy.AstroTime(todayNoon));
console.log('Transit from noon:', transit2 ? transit2.time.date : 'null');

// Get transit - search from prev day noon
const prevDayNoon = new Date(today);
prevDayNoon.setDate(prevDayNoon.getDate() - 1);
prevDayNoon.setHours(12, 0, 0, 0);
const transit3 = Astronomy.SearchHourAngle(Astronomy.Body.Sun, observer, 0, new Astronomy.AstroTime(prevDayNoon));
console.log('Transit from prev noon:', transit3 ? transit3.time.date : 'null');

// Test sunset search from different times
const sunset1 = Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, -1, new Astronomy.AstroTime(todayMidnight), 1);
console.log('Sunset from midnight:', sunset1 ? sunset1.date : 'null');

const sunset2 = Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, -1, new Astronomy.AstroTime(todayNoon), 1);
console.log('Sunset from noon:', sunset2 ? sunset2.date : 'null');

const sunset3 = Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, -1, new Astronomy.AstroTime(prevDayNoon), 1);
console.log('Sunset from prev noon:', sunset3 ? sunset3.date : 'null');

// Test Isya (-18 deg) from different times
const isya1 = Astronomy.SearchAltitude(Astronomy.Body.Sun, observer, -1, new Astronomy.AstroTime(todayMidnight), 1, -18);
console.log('Isya from midnight:', isya1 ? isya1.date : 'null');

const isya2 = Astronomy.SearchAltitude(Astronomy.Body.Sun, observer, -1, new Astronomy.AstroTime(todayNoon), 1, -18);
console.log('Isya from noon:', isya2 ? isya2.date : 'null');

const isya3 = Astronomy.SearchAltitude(Astronomy.Body.Sun, observer, -1, new Astronomy.AstroTime(prevDayNoon), 1, -18);
console.log('Isya from prev noon:', isya3 ? isya3.date : 'null');
