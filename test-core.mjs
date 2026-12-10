/**
 * Test core calculations in Node.js
 */

import { 
  DEFAULT_OBSERVER, 
  computeDailySchedule, 
  formatHijriDate, 
  getTodayHijri,
  formatRemaining,
  getDayProgress
} from './src/core/index.ts';

console.log('🕋 Mizan Compact Muslim Clock - Core Test');
console.log('==========================================\n');

// Test with default Semarang observer
const config = DEFAULT_OBSERVER;
const today = new Date();

console.log(`Observer: ${config.name} (${config.latitude}, ${config.longitude})`);
console.log(`Date: ${today.toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}\n`);

// Test Hijri
const hijri = getTodayHijri(config);
console.log(`Hijri: ${formatHijriDate(hijri)}`);

// Compute full schedule
const schedule = computeDailySchedule(config, today);

console.log('\n📅 13-Point Daily Schedule:');
console.log('---------------------------');
schedule.events.forEach((event, i) => {
  const timeStr = event.time.toLocaleTimeString('id-ID', { hour12: false, hour: '2-digit', minute: '2-digit' });
  const marker = event.id.includes('_end') || event.id.includes('_start') ? '  →' : '';
  console.log(`${(i+1).toString().padStart(2)}. ${event.name.padEnd(25)} ${timeStr}${marker}`);
});

console.log('\n🕌 Qiblah:');
console.log(`   Azimuth: ${schedule.qiblah.azimuth.toFixed(1)}° ${schedule.qiblah.direction}`);
console.log(`   Distance: ${schedule.qiblah.distanceKm.toFixed(0)} km`);

console.log('\n⏰ Active Window:');
if (schedule.activeWindow) {
  const aw = schedule.activeWindow;
  console.log(`   ${aw.name} (${aw.isSunnah ? 'Sunnah' : 'Fardhu'})`);
  console.log(`   Start: ${aw.start.toLocaleTimeString('id-ID', { hour12: false, hour: '2-digit', minute: '2-digit' })}`);
  console.log(`   End:   ${aw.end.toLocaleTimeString('id-ID', { hour12: false, hour: '2-digit', minute: '2-digit' })}`);
  console.log(`   Remaining: ${formatRemaining(aw.remainingMs)}`);
} else {
  console.log('   No active window');
}

console.log(`\n📊 Day Progress: ${(getDayProgress(today) * 100).toFixed(1)}%`);

console.log('\n✅ Core calculations working!');
