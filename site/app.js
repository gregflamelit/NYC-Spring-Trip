const timeZone = 'America/New_York';
const dateFormat = new Intl.DateTimeFormat('en-US', {
  weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC',
});
const shortDateFormat = new Intl.DateTimeFormat('en-US', {
  month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC',
});
const timeFormat = new Intl.DateTimeFormat('en-US', {
  hour: 'numeric', minute: '2-digit', timeZone: 'UTC',
});
const localClock = new Intl.DateTimeFormat('sv-SE', {
  year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone,
});

function element(tag, className, value) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (value) node.textContent = value;
  return node;
}

function timeText(value) {
  return timeFormat.format(new Date('2000-01-01T' + value + 'Z'))
    .replace('AM', 'a.m.').replace('PM', 'p.m.');
}

function stopTime(stop) {
  if (stop.timeLabel) return stop.timeLabel;
  const start = timeText(stop.start);
  if (!stop.end || stop.endEstimate) return start;
  const end = timeText(stop.end);
  const rangeStart = start.slice(-4) === end.slice(-4) ? start.slice(0, -5) : start;
  return rangeStart + '–' + end;
}

function photo([name, alt], className) {
  const img = element('img', className);
  img.src = './images/' + name + '.jpg';
  img.alt = alt;
  img.loading = 'lazy';
  img.width = 768;
  img.height = 512;
  return img;
}

function renderStop(day, stop) {
  const entry = element('li', 'stop');
  entry.id = stop.id;
  const time = element(stop.timeLabel ? 'div' : 'time', 'stop-time', stopTime(stop));
  if (!stop.timeLabel) time.dateTime = day.date + 'T' + stop.start;
  entry.append(time);

  const content = element('div');
  content.append(
    element('p', 'category', stop.category),
    element('h4', null, stop.title),
    element('p', 'location', stop.location),
    element('p', 'description', stop.description),
  );
  if (stop.note) content.append(element('p', 'note', stop.note));

  const actions = element('div', 'stop-actions');
  const directions = 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(stop.map);
  [...stop.links, ['Get directions', directions]].forEach(([label, url], index) => {
    const link = element('a', index === 0 ? 'button primary' : 'button', label);
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener';
    link.setAttribute('aria-label', label + ' — ' + stop.title + ' (opens in a new tab or window)');
    actions.append(link);
  });
  content.append(actions);
  if (stop.photo) content.append(photo(stop.photo, 'stop-photo'));
  entry.append(content);
  return entry;
}

function renderDay(day) {
  const section = element('section', 'day');
  section.id = day.id;
  section.setAttribute('aria-labelledby', day.id + '-title');

  const banner = element('header', 'day-banner');
  const copy = element('div', 'day-banner-copy');
  const title = element('h3', null, day.title);
  title.id = day.id + '-title';
  const date = element('time', 'eyebrow', dateFormat.format(new Date(day.date)));
  date.dateTime = day.date;
  copy.append(date, title);
  const figure = element('div', 'day-image');
  figure.append(photo(day.photo));
  banner.append(copy, figure);

  const stops = element('ol', 'stops');
  day.stops.forEach((stop) => stops.append(renderStop(day, stop)));
  section.append(banner, stops);
  return section;
}

function escapeCalendar(value) {
  return value.replaceAll('\\', '\\\\').replaceAll('\n', '\\n')
    .replaceAll(',', '\\,').replaceAll(';', '\\;');
}

function foldCalendarLine(line) {
  const encoder = new TextEncoder();
  let result = '';
  let length = 0;
  for (const character of line) {
    const size = encoder.encode(character).length;
    if (length + size > 75) {
      result += '\r\n ';
      length = 1;
    }
    result += character;
    length += size;
  }
  return result;
}

function calendarDate(date, time) {
  return date.replaceAll('-', '') + 'T' + time.replace(':', '') + '00';
}

function makeCalendar(now) {
  const stamp = now.toISOString().replace(/[-:]|\.\d{3}/g, '');
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//NYC Weekend with Friends//Itinerary//EN',
    'CALSCALE:GREGORIAN', 'X-WR-CALNAME:NYC Weekend with Friends', 'X-WR-TIMEZONE:' + timeZone,
    'BEGIN:VTIMEZONE', 'TZID:' + timeZone,
    'BEGIN:DAYLIGHT', 'DTSTART:20070311T020000', 'TZOFFSETFROM:-0500', 'TZOFFSETTO:-0400',
    'TZNAME:EDT', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU', 'END:DAYLIGHT',
    'BEGIN:STANDARD', 'DTSTART:20071104T020000', 'TZOFFSETFROM:-0400', 'TZOFFSETTO:-0500',
    'TZNAME:EST', 'RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU', 'END:STANDARD', 'END:VTIMEZONE',
  ];
  itinerary.forEach((day) => day.stops.filter((stop) => stop.start).forEach((stop) => {
    lines.push(
      'BEGIN:VEVENT',
      'UID:' + day.date + '-' + stop.id + '@gregflamelit.github.io',
      'DTSTAMP:' + stamp,
      'DTSTART;TZID=' + timeZone + ':' + calendarDate(day.date, stop.start),
    );
    if (stop.end) lines.push('DTEND;TZID=' + timeZone + ':' + calendarDate(day.date, stop.end));
    const notes = [stop.description, stop.note, ...stop.links.map(([label, url]) => label + ': ' + url)];
    lines.push(
      'SUMMARY:' + escapeCalendar(stop.title),
      'LOCATION:' + escapeCalendar(stop.location),
      'DESCRIPTION:' + escapeCalendar(notes.filter(Boolean).join('\n')),
      'STATUS:TENTATIVE',
      'URL:' + stop.links[0][1],
      'END:VEVENT',
    );
  }));
  return [...lines, 'END:VCALENDAR', ''].map(foldCalendarLine).join('\r\n');
}

function showNextStop(now) {
  const local = localClock.format(now);
  const upcomingDay = itinerary.find((day) =>
    day.stops.some((stop) => stop.start && day.date + ' ' + stop.start >= local),
  );
  const panel = document.querySelector('#next-stop');
  panel.hidden = !upcomingDay;
  if (!upcomingDay) return;
  const stop = upcomingDay.stops.find((item) => item.start && upcomingDay.date + ' ' + item.start >= local);
  const link = document.querySelector('#next-link');
  link.href = '#' + stop.id;
  link.textContent = dateFormat.format(new Date(upcomingDay.date)) + ' · ' + stopTime(stop) + ' · ' + stop.title;
}

const days = document.querySelector('#days');
days.append(...itinerary.map(renderDay));
document.querySelector('#trip-date').textContent = shortDateFormat.formatRange(
  new Date(itinerary[0].date), new Date(itinerary.at(-1).date),
);
const calendar = document.querySelector('#calendar');
calendar.href = URL.createObjectURL(new Blob([makeCalendar(new Date())], { type: 'text/calendar;charset=utf-8' }));
calendar.hidden = false;
showNextStop(new Date());
window.setInterval(() => showNextStop(new Date()), 60_000);

if (location.hash.length > 1) {
  document.getElementById(location.hash.slice(1))?.scrollIntoView();
}
