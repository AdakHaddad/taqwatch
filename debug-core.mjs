/**
 * Debug core calculations
 */

import { 
  DEFAULT_OBSERVER, 
  computeSolarEvents,
  computeDailySchedule
} from './src/core/index.ts';

const config = DEFAULT_OBSERVER;
const today = new Date();

console.log('=== DEBUG SOLAR EVENTS ===\n');

const events = computeSolarEvents(config, today);
console.log('Solar events from computeSolarEvents:');
events.forEach((e, i) => {
  console.log(`  ${i+1}. ${e.name} (${e.id}): ${e.time.toLocaleString()}`);
});

console.log('\n=== DEBUG DAILY SCHEDULE ===\n');

const schedule = computeDailySchedule(config, today);
console.log('All markers in schedule:');
schedule.events.forEach((e, i) => {
  const timeStr = e.time.toLocaleTimeString('id-ID', { hour12: false, hour: '2-digit', minute: '2-digit' });
  const dateStr = e.time.toLocaleDateString('id-ID');
  console.log(`  ${(i+1).toString().padStart(2)}. ${e.name.padEnd(25)} ${dateStr} ${timeStr} [${e.id}]`);
});

console.log('\n=== KEY EVENTS ===');
['subuh', 'syuruq', 'duha_awal', 'dzuhur', 'ashar', 'maghrib', 'isya', 'adzan_awal', 'imsak'].forEach(id => {
  const e = schedule.events.find(x => x.id === id);
  if (e) console.log(`  ${id}: ${e.time.toLocaleString()}`);
});
