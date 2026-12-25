const DEFAULT_TIMEZONE = 'Asia/Karachi';

function storeTimezone() {
  const timeZone = process.env.STORE_TIMEZONE || DEFAULT_TIMEZONE;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone });
    return timeZone;
  } catch {
    console.warn(`[time] Unknown STORE_TIMEZONE "${timeZone}", using ${DEFAULT_TIMEZONE}`);
    return DEFAULT_TIMEZONE;
  }
}

// What a clock on the restaurant's wall shows at a given moment.
function toLocal(date, timeZone) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  }).formatToParts(date);
  const local = Object.fromEntries(parts.map(({ type, value }) => [type, Number(value)]));
  return {
    year: local.year,
    month: local.month,
    day: local.day,
    hour: local.hour,
    minute: local.minute,
    second: local.second,
    ms: date.getMilliseconds(),
  };
}

function wallClock({ year, month, day, hour = 0, minute = 0, second = 0, ms = 0 }) {
  return Date.UTC(year, month - 1, day, hour, minute, second, ms);
}

// The reverse. The day may run past the ends of the month (0, -5, 40) so callers can
// do calendar arithmetic. The offset is looked up twice because the first guess can
// land on the wrong side of a daylight saving change.
function fromLocal(local, timeZone) {
  const wall = wallClock(local);
  const offsetAt = (time) => wallClock(toLocal(new Date(time), timeZone)) - time;
  const guess = wall - offsetAt(wall);
  return new Date(wall - offsetAt(guess));
}

module.exports = { storeTimezone, toLocal, fromLocal };
