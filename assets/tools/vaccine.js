// Vaccine date calculator (guides/vaccine-schedule-calculator, Dec 2026). One script for both languages, chosen by <html lang>.
// It runs in the browser only: nothing typed here is sent anywhere. The answers are kept in localStorage ('pc-vaccine-tool')
// so the dates are still there on the next visit; "Clear" removes them.
// Rules: Singapore Vaccination Guidelines for Dogs and Cats (AVS and the Singapore Veterinary Association, 2020):
//   core series from 6-8 weeks, every 2-4 weeks until 16 weeks or older; a booster within a year of the last puppy or
//   kitten dose; core vaccines registered for yearly boosters; adults with no known history get two doses 2-4 weeks apart.
// WSAVA 2024 adds that the first booster can be given from 26 weeks of age (shown as a note, not as the date).
(function () {
  'use strict';
  var root = document.getElementById('vx');
  if (!root) return;
  var zh = document.documentElement.lang.indexOf('zh') === 0;
  var DAY = 864e5, W16 = 112, KEY = 'pc-vaccine-tool';

  var T = zh ? {
    next: '下一针', nextFor: '{n} 的下一针', late: '已逾期', dueBy: '最迟 {d}',
    window: '可在 {a} 至 {b} 之间接种', windowFirst: '第一针通常在 6 至 8 周龄之间：{a} 至 {b}',
    asap: '尽快接种', given: '已接种', fromRecord: '你填写的记录', nextTag: '下一针', lateTag: '逾期',
    series: {dog: '幼犬疫苗', cat: '幼猫疫苗'}, seriesN: {dog: '幼犬疫苗 第 {k} 针', cat: '幼猫疫苗 第 {k} 针'},
    first: '第一针', second: '第二针', booster1: '第一次加强针', yearly: '每年加强针', last: '最近一次核心疫苗',
    core: {dog: '核心疫苗：犬瘟热、犬腺病毒、犬细小病毒', cat: '核心疫苗：猫瘟（猫泛白细胞减少症）、猫杯状病毒、猫疱疹病毒'},
    subSeries: '每针间隔 2 至 4 周，直到 16 周龄或以上',
    subB1: '最后一针幼年疫苗后一年内。有些兽医会从 26 周龄（{d}）起接种。',
    subYearly: '新加坡的核心疫苗注册为每年加强一次。',
    subB2: '没有记录时，两针间隔 2 至 4 周。',
    age: {w: '今天 {n} 周大', m: '今天 {n} 个月大', y: '今天 {n} 岁'},
    rel: {today: '今天', tomorrow: '明天', days: '{n} 天后', weeks: '{n} 周后', months: '约 {n} 个月后', agoDays: '逾期 {n} 天', agoWeeks: '逾期 {n} 周', agoMonths: '逾期约 {n} 个月'},
    noteSpacing: '诊所的安排可能会早或晚一两周，以兽医给的日期为准。',
    noteLateSeries: '请尽快预约。兽医会决定是否需要多打一针。',
    noteLate: '请尽快预约兽医。',
    noteLateStart: '超过 8 周龄才开始也没关系，疫苗会一直打到 16 周龄或以上。',
    noteFirstEver: '如果这是它这辈子的第一针，第二针应在 2 至 4 周后：{a} 至 {b}。',
    noteLost: '如果它以前打过疫苗但记录不见了，请告诉兽医，由兽医决定是否重新开始。',
    noteInterval: '如果兽医定了更长的间隔，以疫苗手册上的日期为准。',
    errFuture: '出生日期晚于今天，请检查一下。', errOld: '出生日期太早了，请检查一下。',
    errLastFuture: '这个日期晚于今天。请填写已经打过的最近一针。', errLastEarly: '这个日期早于 4 周龄，请检查两个日期。',
    calName: '{n}：{w}', calNameNo: '宠物疫苗：{w}', calNote: '日期由 pawconnectsocial.com 的疫苗日期计算器算出，请以兽医的安排为准。',
    file: '宠物疫苗日期.ics'
  } : {
    next: 'Next vaccine', nextFor: 'Next vaccine for {n}', late: 'Overdue', dueBy: 'Due by {d}',
    window: 'Any day from {a} to {b}', windowFirst: 'The first one is usually at 6 to 8 weeks of age: {a} to {b}',
    asap: 'As soon as you can', given: 'Given', fromRecord: 'From your record', nextTag: 'Next', lateTag: 'Overdue',
    series: {dog: 'Puppy vaccine', cat: 'Kitten vaccine'}, seriesN: {dog: 'Puppy vaccine {k}', cat: 'Kitten vaccine {k}'},
    first: 'First vaccine', second: 'Second vaccine', booster1: 'First booster', yearly: 'Yearly booster', last: 'Last core vaccine',
    core: {dog: 'Core vaccine: distemper, adenovirus and parvovirus', cat: 'Core vaccine: panleukopenia, calicivirus and herpesvirus'},
    subSeries: 'Every 2 to 4 weeks until 16 weeks of age or older',
    subB1: 'Within a year of the last puppy or kitten vaccine. Some vets give it from 26 weeks of age ({d}).',
    subYearly: 'Core vaccines in Singapore are registered for yearly boosters.',
    subB2: 'With no record, two doses 2 to 4 weeks apart.',
    age: {w: '{n} weeks old today', m: '{n} months old today', y: '{n} years old today', w1: '1 week old today', m1: '1 month old today', y1: '1 year old today'},
    rel: {today: 'Today', tomorrow: 'Tomorrow', days: 'In {n} days', weeks: 'In {n} weeks', months: 'In about {n} months', agoDays: '{n} days overdue', agoWeeks: '{n} weeks overdue', agoMonths: 'About {n} months overdue', agoDay: '1 day overdue', agoWeek: '1 week overdue', week: 'In 1 week', month: 'In about 1 month', agoMonth: 'About 1 month overdue'},
    noteSpacing: 'Clinics space these differently, so your dates may move by a week or two. Go by the dates your vet gives you.',
    noteLateSeries: 'Book a visit soon. Your vet will say whether the course needs an extra dose.',
    noteLate: 'Book a visit with your vet soon.',
    noteLateStart: 'Starting after 8 weeks of age is fine. The course still runs until 16 weeks of age or older.',
    noteFirstEver: 'If this was your pet’s first vaccine ever, a second dose is due 2 to 4 weeks after it: {a} to {b}.',
    noteLost: 'If your pet was vaccinated before and the record is lost, tell your vet. They decide whether to start again.',
    noteInterval: 'If your vet set a longer interval, go by the date in the booklet.',
    errFuture: 'The date of birth is after today. Check the date.', errOld: 'The date of birth is too far back. Check the date.',
    errLastFuture: 'That date is after today. Enter the last vaccine your pet already had.', errLastEarly: 'That is before 4 weeks of age. Check both dates.',
    calName: '{n}: {w}', calNameNo: 'Pet vaccine: {w}', calNote: 'Worked out with the vaccine date calculator at pawconnectsocial.com. Your vet’s dates come first.',
    file: 'pet-vaccine-dates.ics'
  };

  // ---------- Dates as whole days (UTC), so a date never shifts with the time zone ----------
  function parse(v) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || '');
    if (!m) return null;
    var d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    return d.getUTCDate() === +m[3] ? Math.round(d / DAY) : null;
  }
  function iso(d) { return new Date(d * DAY).toISOString().slice(0, 10); }
  function today() { var n = new Date(); return Math.round(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()) / DAY); }
  function addYear(d) {
    var x = new Date(d * DAY), m = x.getUTCMonth(), t = new Date(Date.UTC(x.getUTCFullYear() + 1, m, x.getUTCDate()));
    if (t.getUTCMonth() !== m) t = new Date(Date.UTC(x.getUTCFullYear() + 1, m + 1, 0));   // 29 Feb -> 28 Feb
    return Math.round(t / DAY);
  }
  var longF = new Intl.DateTimeFormat(zh ? 'zh-CN' : 'en-GB', {weekday: 'short', day: 'numeric', month: zh ? 'long' : 'short', year: 'numeric', timeZone: 'UTC'});
  var shortF = new Intl.DateTimeFormat(zh ? 'zh-CN' : 'en-GB', {day: 'numeric', month: zh ? 'long' : 'short', year: 'numeric', timeZone: 'UTC'});
  var dmF = new Intl.DateTimeFormat(zh ? 'zh-CN' : 'en-GB', {day: 'numeric', month: zh ? 'long' : 'short', timeZone: 'UTC'});
  function long(d) { var s = longF.format(new Date(d * DAY)); return zh ? s : s.replace(',', ''); }
  function short(d) { return shortF.format(new Date(d * DAY)); }
  function year(d) { return new Date(d * DAY).getUTCFullYear(); }
  function range(a, b, now) {   // "30 Dec to 13 Jan": the year only when it isn't this year
    var same = year(a) === year(now) && year(b) === year(now);
    return [same ? dmF.format(new Date(a * DAY)) : short(a), same ? dmF.format(new Date(b * DAY)) : short(b)];
  }
  function fill(s, o) { return s.replace(/\{(\w)\}/g, function (_, k) { return o[k]; }); }
  function rel(d, now) {
    var n = d - now, r = T.rel, a = Math.abs(n);
    if (n === 0) return r.today;
    if (n === 1) return r.tomorrow;
    if (n > 0) {
      if (n < 14) return fill(r.days, {n: n});
      if (n < 63) { var w = Math.round(n / 7); return w === 1 && r.week ? r.week : fill(r.weeks, {n: w}); }
      var mo = Math.round(n / 30.44); return mo === 1 && r.month ? r.month : fill(r.months, {n: mo});
    }
    if (a < 14) return a === 1 && r.agoDay ? r.agoDay : fill(r.agoDays, {n: a});
    if (a < 63) { var wa = Math.round(a / 7); return wa === 1 && r.agoWeek ? r.agoWeek : fill(r.agoWeeks, {n: wa}); }
    var ma = Math.round(a / 30.44); return ma === 1 && r.agoMonth ? r.agoMonth : fill(r.agoMonths, {n: ma});
  }
  function age(dob, now) {
    var days = now - dob, a = T.age, n, k;
    if (days < W16 + 28) { n = Math.floor(days / 7); k = 'w'; }
    else if (days < 730) { n = Math.floor(days / 30.44); k = 'm'; }
    else { n = new Date(now * DAY).getUTCFullYear() - new Date(dob * DAY).getUTCFullYear(); if (iso(now).slice(5) < iso(dob).slice(5)) n--; k = 'y'; }
    return n === 1 && a[k + '1'] ? a[k + '1'] : fill(a[k], {n: n});
  }

  // ---------- The plan ----------
  // Items: {kind, date, from, to, sub, state}. 'given' is the vaccine the person entered; the rest are ahead.
  function series(start, dob) {   // doses 4 weeks apart until one falls on or after 16 weeks of age
    var out = [], d = start;
    for (var i = 0; i < 6; i++) {
      out.push(d);
      if (d - dob >= W16) break;
      var next = d + 28, w16 = dob + W16;
      if (w16 >= d + 14 && w16 < next) next = w16;   // land the last dose on the 16-week birthday when it falls inside the window
      d = next;
    }
    return out;
  }
  function plan(species, dob, last, now) {
    var items = [], notes = [], spacing = false;
    function yearly(from, count) { var d = from; for (var i = 0; i < count; i++) { d = addYear(d); items.push({kind: 'yearly', date: d, sub: T.subYearly}); } }
    function booster1(final) {
      var d = addYear(final), early = dob + 182;
      items.push({kind: 'booster1', date: d, by: true, sub: fill(T.subB1, {d: short(Math.max(early, final + 28))})});
      return d;
    }
    function runSeries(start, numbered, firstWindow) {
      var doses = series(start, dob);
      doses.forEach(function (d, i) {
        items.push({kind: numbered ? 'seriesN' : 'series', k: i + 1, date: d, sub: T.subSeries, from: i === 0 && firstWindow ? firstWindow[0] : null, to: i === 0 && firstWindow ? firstWindow[1] : null, firstWin: i === 0 && firstWindow && firstWindow[2]});
      });
      if (doses.length > 1) spacing = true;
      yearly(booster1(doses[doses.length - 1]), 1);
    }
    if (last == null) {
      if (now - dob < W16) {   // nothing yet, still a puppy or kitten: plan the course from the date of birth
        if (now < dob + 42) runSeries(dob + 56, true, [dob + 42, dob + 56, true]);
        else if (now <= dob + 56) runSeries(dob + 56, true, [now, dob + 56, true]);
        else { runSeries(now, true, null); items[0].asap = true; notes.push(T.noteLateStart); }
      } else {   // no known vaccines: two doses 2 to 4 weeks apart, then yearly
        items.push({kind: 'first', date: now, asap: true, sub: T.subB2});
        items.push({kind: 'second', date: now + 28, from: now + 14, to: now + 28, sub: T.subB2});
        yearly(now + 28, 2);
        notes.push(T.noteLost);
      }
    } else {
      items.push({kind: 'given', date: last});
      var at = last - dob;
      if (at < W16) {   // the course is under way
        var next = last + 28, w16 = dob + W16;
        if (w16 >= last + 14 && w16 < next) next = w16;
        var late = next < now;
        var doses = series(late ? now : next, dob);
        doses.forEach(function (d, i) {
          var it = {kind: 'series', date: d, sub: T.subSeries};
          if (i === 0) { it.from = last + 14; it.to = next; if (late) { it.date = next; it.late = true; } }
          items.push(it);
        });
        if (doses.length > 1) spacing = true;
        yearly(booster1(doses[doses.length - 1]), 1);
        if (late) notes.push(T.noteLateSeries);
      } else if (at < 365) {   // a dose after 16 weeks within the first year: the end of the course, so the first booster is next
        var b = addYear(last);
        if (b < now) { items.push({kind: 'booster1', date: b, late: true, sub: fill(T.subB1, {d: short(Math.max(dob + 182, last + 28))})}); yearly(now, 1); notes.push(T.noteLate); }
        else yearly(booster1(last), 1);
        if (now - last <= 70) { var r = range(last + 14, last + 28, now); notes.push(fill(T.noteFirstEver, {a: r[0], b: r[1]})); }
      } else {   // an adult: a year after the last one
        var y = addYear(last);
        if (y < now) { items.push({kind: 'yearly', date: y, late: true, sub: T.subYearly}); yearly(now, 2); notes.push(T.noteLate); }
        else { items.push({kind: 'yearly', date: y, sub: T.subYearly}); yearly(y, 2); }
        notes.push(T.noteInterval);
      }
    }
    if (spacing) notes.push(T.noteSpacing);
    var nextItem = null;
    items.forEach(function (it) {
      if (it.kind === 'given') it.state = 'done';
      else if (!nextItem) { nextItem = it; it.state = it.late ? 'late' : 'next'; }
      else it.state = 'later';
    });
    return {items: items, notes: notes, next: nextItem};
  }

  function label(it, species) {
    switch (it.kind) {
      case 'given': return T.last;
      case 'seriesN': return fill(T.seriesN[species], {k: it.k});
      case 'series': return T.series[species];
      case 'first': return T.first;
      case 'second': return T.second;
      case 'booster1': return T.booster1;
      default: return T.yearly;
    }
  }

  // ---------- The page ----------
  var form = root.querySelector('form'), out = document.getElementById('vx-out');
  var f = {name: form.elements.name, dob: form.elements.dob, last: form.elements.last, none: form.elements.none};
  var current = null;
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function species() { var c = form.querySelector('input[name="species"]:checked'); return c ? c.value : 'dog'; }
  function setInvalid(input, bad) { if (bad) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid'); }

  function read() {
    var now = today(), sp = species(), dob = parse(f.dob.value), last = f.none.checked ? null : parse(f.last.value);
    var name = f.name.value.trim().slice(0, 30), err = null, errField = null;
    f.last.disabled = f.none.checked;
    f.dob.max = iso(now); f.last.max = iso(now);
    if (dob != null && dob > now) { err = T.errFuture; errField = f.dob; }
    else if (dob != null && now - dob > 365 * 30) { err = T.errOld; errField = f.dob; }
    else if (dob != null && last != null && last > now) { err = T.errLastFuture; errField = f.last; }
    else if (dob != null && last != null && last - dob < 28) { err = T.errLastEarly; errField = f.last; }
    setInvalid(f.dob, errField === f.dob); setInvalid(f.last, errField === f.last);
    return {now: now, sp: sp, dob: dob, last: last, name: name, err: err, needLast: dob != null && last == null && !f.none.checked};
  }

  function render() {
    var s = read();
    save();
    out.replaceChildren();
    current = null;
    out.classList.toggle('is-empty', s.dob == null || !!s.err || s.needLast);
    if (s.dob == null || s.needLast) {
      var empty = el('div', 'vx-empty');
      empty.appendChild(el('p', 'vx-empty-title', s.dob == null ? out.dataset.emptyDob : out.dataset.emptyLast));
      var ghost = el('div', 'vx-ghost'); ghost.setAttribute('aria-hidden', 'true');
      for (var g = 0; g < 4; g++) ghost.appendChild(el('span'));
      empty.appendChild(ghost);
      out.appendChild(empty);
      return;
    }
    if (s.err) { var e = el('p', 'vx-err', s.err); e.setAttribute('role', 'alert'); out.appendChild(e); return; }

    var p = plan(s.sp, s.dob, s.last, s.now), n = p.next;
    current = {p: p, s: s};
    var head = el('div', 'vx-head' + (n.state === 'late' ? ' is-late' : ''));
    var kick = el('p', 'vx-kicker', s.name ? fill(T.nextFor, {n: s.name}) : T.next);
    kick.appendChild(el('span', 'vx-age', age(s.dob, s.now)));
    head.appendChild(kick);
    head.appendChild(el('p', 'vx-date', n.asap ? T.asap : (n.by && n.state !== 'late' ? fill(T.dueBy, {d: long(n.date)}) : long(n.date))));
    var what = el('p', 'vx-what');
    what.appendChild(el('strong', null, label(n, s.sp)));
    if (!n.asap) { what.appendChild(document.createTextNode(' · ')); what.appendChild(el('span', n.state === 'late' ? 'vx-late' : null, rel(n.date, s.now))); }
    head.appendChild(what);
    if (n.from != null && n.state !== 'late') {
      var r = range(Math.max(n.from, s.now), n.to, s.now);
      head.appendChild(el('p', 'vx-range', fill(n.firstWin ? T.windowFirst : T.window, {a: r[0], b: r[1]})));
    }
    head.appendChild(el('p', 'vx-core', T.core[s.sp]));
    out.appendChild(head);

    var list = el('ol', 'vx-list'), lastSub = null;
    p.items.forEach(function (it) {
      var li = el('li', 'is-' + it.state);
      var when = el('span', 'vx-when');
      when.appendChild(el('time', null, it.asap ? T.asap : short(it.date)));
      if (!it.asap) when.firstChild.setAttribute('datetime', iso(it.date));
      li.appendChild(when);
      var body = el('span', 'vx-item');
      var t = el('strong', null, label(it, s.sp));
      if (it.state === 'next' || it.state === 'late') t.appendChild(el('em', 'vx-tag', it.state === 'late' ? T.lateTag : T.nextTag));
      if (it.state === 'done') t.appendChild(el('em', 'vx-tag is-done', T.given));
      body.appendChild(t);
      var sub = it.kind === 'given' ? T.fromRecord : it.sub;   // a line already said in the row above isn't repeated
      if (sub && sub !== lastSub) body.appendChild(el('span', 'vx-sub', sub));
      lastSub = sub;
      li.appendChild(body);
      list.appendChild(li);
    });
    out.appendChild(list);
    p.notes.forEach(function (t) { out.appendChild(el('p', 'vx-note', t)); });

    var actions = el('div', 'vx-actions');
    var cal = el('button', 'vx-btn', out.dataset.cal); cal.type = 'button'; cal.addEventListener('click', calendar);
    var pr = el('button', 'vx-btn ghost', out.dataset.print); pr.type = 'button'; pr.addEventListener('click', function () { window.print(); });
    actions.appendChild(cal); actions.appendChild(pr);
    out.appendChild(actions);
    var tpl = document.getElementById('vx-app-tpl');
    if (tpl) out.appendChild(tpl.content.cloneNode(true));
  }

  // ---------- Add to calendar: an .ics file with the dates ahead, each with a reminder at 9 am a week before ----------
  function fold(line) {   // RFC 5545: lines of at most 75 bytes, continued with a space
    var out = '', bytes = 0, enc = new TextEncoder();
    for (var ch of line) { var n = enc.encode(ch).length; if (bytes + n > 73) { out += '\r\n '; bytes = 1; } out += ch; bytes += n; }
    return out;
  }
  function esc(s) { return String(s).replace(/[\\;,]/g, function (c) { return '\\' + c; }).replace(/\n/g, '\\n'); }
  function calendar() {
    if (!current) return;
    var s = current.s, stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    var lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//PawConnect//Vaccine dates//' + (zh ? 'ZH' : 'EN'), 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
    current.p.items.forEach(function (it, i) {
      if (it.state === 'done') return;
      var d = it.state === 'late' || it.asap ? s.now : it.date, w = label(it, s.sp);
      var title = s.name ? fill(T.calName, {n: s.name, w: w}) : fill(T.calNameNo, {w: w});
      lines.push('BEGIN:VEVENT', 'UID:' + stamp + '-' + i + '@pawconnectsocial.com', 'DTSTAMP:' + stamp,
        'DTSTART;VALUE=DATE:' + iso(d).replace(/-/g, ''), 'DTEND;VALUE=DATE:' + iso(d + 1).replace(/-/g, ''),
        'SUMMARY:' + esc(title), 'DESCRIPTION:' + esc(T.core[s.sp] + '\n' + T.calNote), 'TRANSP:TRANSPARENT',
        'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc(title), 'TRIGGER:-P6DT15H', 'END:VALARM', 'END:VEVENT');
    });
    lines.push('END:VCALENDAR');
    var a = document.createElement('a');
    a.href = 'data:text/calendar;charset=utf-8,' + encodeURIComponent(lines.map(fold).join('\r\n') + '\r\n');
    a.download = T.file;
    document.body.appendChild(a); a.click(); a.remove();
  }

  // ---------- Keep the answers in this browser ----------
  function save() {
    try {
      if (!f.name.value && !f.dob.value && !f.last.value && !f.none.checked) localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, JSON.stringify({sp: species(), name: f.name.value, dob: f.dob.value, last: f.last.value, none: f.none.checked}));
    } catch (e) {}
  }
  function restore() {
    try {
      var v = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (!v) return;
      var r = form.querySelector('input[name="species"][value="' + (v.sp === 'cat' ? 'cat' : 'dog') + '"]'); if (r) r.checked = true;
      f.name.value = v.name || ''; f.dob.value = v.dob || ''; f.last.value = v.last || ''; f.none.checked = !!v.none;
    } catch (e) {}
  }
  form.addEventListener('input', render);
  form.addEventListener('change', render);
  form.addEventListener('submit', function (e) {   // phones: the dates sit under the form, so the button takes you there
    e.preventDefault(); render();
    var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    out.scrollIntoView({behavior: reduce ? 'auto' : 'smooth', block: 'start'});
    out.setAttribute('tabindex', '-1'); out.focus({preventScroll: true});
  });
  form.addEventListener('reset', function () {
    try { localStorage.removeItem(KEY); } catch (e) {}
    setTimeout(render, 0);
  });
  restore();
  root.classList.add('is-ready');
  render();

  // For checking the rules from the browser console: __pcVaccinePlan('dog', '2026-10-20', '2026-12-01', '2026-12-16').
  if (typeof window !== 'undefined') window.__pcVaccinePlan = function (sp, dob, last, now) { return plan(sp, parse(dob), last ? parse(last) : null, parse(now)); };
})();
