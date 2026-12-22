// Turns the positioned text of a card statement into transactions.
// Pure functions, no DOM: used by index.html and by tests/.
(function (root) {
  const MON = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
  const M = '(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?';
  const DATE = [
    '\\d{4}-\\d{2}-\\d{2}',
    '\\d{1,2}[/-]\\d{1,2}[/-](?:\\d{4}|\\d{2})',
    '\\d{1,2}\\.\\d{1,2}\\.(?:\\d{4}|\\d{2})?',
    '\\d{1,2}[/-]\\d{1,2}',
    `\\d{1,2}[ -]?${M}(?:,?[ -]?(?:20\\d{2}|'\\d{2}|\\d{2}(?=\\s)))?`,
    `${M} ?\\d{1,2}(?:,? 20\\d{2})?`,
  ].join('|');
  const dateRe = new RegExp(`^(${DATE})\\*?(?=[\\s|]|$)`, 'i');
  const CUR = '(?:US\\$|CA\\$|A\\$|S\\$|[$£€₹¥]|Rs\\.?|INR|USD|GBP|EUR|CAD|AUD|SGD|AED|CHF)';
  const amtRe = () => new RegExp(
    `(?<![\\w.,/])([-–−+(])?\\s*(?:${CUR}\\s*)?([-–−+])?\\s*(\\d{1,3}(?:[.,']\\d{2,3})+[.,]\\d{2}|\\d+[.,]\\d{2})(?![\\d/%]|[.,]\\d)(\\s*\\))?(?:\\s?([-–−])(?=\\s|$)|\\s*(CR|DR)\\b\\.?|\\s+([CD])(?=\\s*$))?`, 'gi');

  // "1,234.56", "1.234,56" and "1,23,456.78" -> cents; null when it is not money (12.05.26)
  function cents(s) {
    const dec = s[s.length - 3], whole = s.slice(0, -3);
    if (whole.includes(dec)) return null;
    if (/[.,']/.test(whole) && !/^\d{1,3}([.,']\d{2,3})*[.,']\d{3}$/.test(whole)) return null;
    return Number(whole.replace(/\D/g, '')) * 100 + Number(s.slice(-2));
  }

  function amounts(text) {
    const out = [];
    for (const m of text.matchAll(amtRe())) {
      const c = cents(m[3]);
      if (c === null) continue;
      const sfx = (m[6] || m[7] || '').toUpperCase();
      const neg = /[-–−]/.test((m[1] || '') + (m[2] || '') + (m[5] || '')) || (m[1] === '(' && !!m[4]);
      const plus = /\+/.test((m[1] || '') + (m[2] || ''));
      out.push({ c, neg, plus, cr: sfx[0] === 'C', dr: sfx[0] === 'D', at: m.index, end: m.index + m[0].length });
    }
    return out;
  }

  // Text items {str,x,y,w,h} of one page -> visual lines, a tab marking each wide gap
  function toLines(items) {
    const sorted = items.filter(i => i.str.trim()).sort((a, b) => b.y - a.y || a.x - b.x);
    const rows = [];
    for (const it of sorted) {
      const r = rows[rows.length - 1];
      if (r && Math.abs(r.y - it.y) <= Math.max(2, it.h * 0.35)) r.items.push(it);
      else rows.push({ y: it.y, items: [it] });
    }
    return rows.map(r => {
      r.items.sort((a, b) => a.x - b.x);
      let text = '', end = null;
      const spans = [];
      for (const it of r.items) {
        if (end !== null) {
          const gap = it.x - end, h = it.h || 9;
          text += gap > h * 1.8 ? '\t' : gap > h * 0.12 || /^\s/.test(it.str) ? ' ' : '';
        }
        spans.push({ at: text.length, end: text.length + it.str.length, x: it.x, w: it.w, n: it.str.length });
        text += it.str;
        end = Math.max(end ?? -Infinity, it.x + it.w);
      }
      return { text, spans };
    });
  }

  const xAt = (line, i) => {
    const s = line.spans.find(s => i >= s.at && i <= s.end) || line.spans[line.spans.length - 1];
    return s ? s.x + (s.n ? s.w * (i - s.at) / s.n : 0) : 0;
  };

  const HEAD = {
    debit: /\b(debits?|withdrawals?|paid out|money out)\b/i,
    credit: /\b(credits?|deposits?|paid in|money in)\b/i,
    balance: /\bbalance\b/i,
    amount: /\bamount\b/i,
    points: /\bpoints?\b/i,
  };
  function header(line) {
    const t = line.text;
    if (!/\bdate\b/i.test(t) || !/descr|detail|particular|merchant|transaction|payee|narration|amount/i.test(t) || amounts(t).length) return null;
    const cols = {};
    for (const k in HEAD) {
      const m = HEAD[k].exec(t);
      if (m) cols[k] = { l: xAt(line, m.index), r: xAt(line, m.index + m[0].length) };
    }
    if (!(cols.debit && cols.credit)) { delete cols.debit; delete cols.credit; }
    return cols;
  }

  const NOISE = /^(total\b(?! wine)|sub-?total|(previous|new|opening|closing|starting|ending|statement) balance|balance (brought|carried|b\/f|c\/f)|minimum (payment|amount)|credit limit|available credit|payment due|through\b|to \d)/i;
  const PAYMENT = /\b(payments?|autopay|auto-?pay|thank ?you|neft|imps|rtgs|bbps|direct debit|e-?pay|bill ?pay)\b/i;

  function rawDate(s) {
    s = s.toLowerCase().replace(/\.$/, '');
    let m = s.match(/^(\d{4})-(\d\d)-(\d\d)$/);
    if (m) return { y: +m[1], m: +m[2], d: +m[3] };
    m = s.match(/([a-z]{3})/);
    if (m) {
      const mo = MON.indexOf(m[1]) + 1, lead = /^\d/.test(s), n = s.match(/\d+/g).map(Number);
      return { m: mo, d: n[0], y: n[1], lead };
    }
    const n = s.split(/[/.-]/).filter(Boolean).map(Number);
    return { a: n[0], b: n[1], y: n[2], dot: s.includes('.') };
  }

  function currency(text) {
    const n = re => (text.match(re) || []).length;
    const score = { INR: n(/₹|\bRs\.?(?=\s?[\d)])|\bINR\b/g), GBP: n(/£|\bGBP\b/g), EUR: n(/€|\bEUR\b/g), AED: n(/\bAED\b/g), CHF: n(/\bCHF\b/g), USD: n(/\$/g) || n(/\bUSD\b/g) };
    const [best, k] = Object.entries(score).sort((a, b) => b[1] - a[1])[0];
    if (!k) return '';
    if (best === 'USD') for (const [c, re] of [['CAD', /\bCAD\b|CA\$|\bCanada\b/g], ['AUD', /\bAUD\b|A\$|\bAustralia\b/g], ['SGD', /\bSGD\b|S\$(?=\s?\d)/g]]) if (n(re) >= 3 && n(re) > n(/\bUSD\b/g)) return c;
    return best;
  }

  function parse(pages) {
    const lines = pages.flatMap(toLines);
    const text = lines.map(l => l.text).join('\n');
    let cur = currency(text), cols = null, section = '', held = null;
    const rows = [], interest = [];

    for (const line of lines) {
      const h = header(line);
      if (h) { cols = h; held = null; continue; }
      const t = line.text, clean = t.replace(/\s+/g, ' ').trim();
      if (clean.length < 70 && !amounts(t).length && !dateRe.test(clean)) {
        if (/^(payments?|credits?|refunds?)\b.*\b(credits?|payments?|adjustments?|refunds?|received)\b|^(payments?|credits?|refunds?)$/i.test(clean)) section = 'credit';
        else if (/^(standard )?(purchases?|transactions?|new charges|fees|interest|cash advances?|charges|debits)\b/i.test(clean)) section = '';
      }
      const im = clean.match(/^interest charged? on [a-z ]+/i);
      if (im) {
        const a = amounts(clean)[0];
        if (a && a.c > 0) interest.push({ raw: im[0].trim(), c: a.c });
        continue;
      }

      // The date may open the line or any column of it (statements with a side panel)
      let off = -1, m = null, p = 0;
      for (const seg of t.split('\t')) {
        const lead = seg.length - seg.trimStart().length;
        m = dateRe.exec(seg.trimStart());
        if (m) { off = p + lead; break; }
        p += seg.length + 1;
      }
      let date, start;
      if (m) {
        date = m[1]; start = off + m[0].length;
        const skip = /^[\s|]*(\d{1,2}:\d{2}(:\d{2})?(\s?[ap]m)?[\s|]+)?/i;
        start += skip.exec(t.slice(start))[0].length;
        const m2 = dateRe.exec(t.slice(start));            // posting date
        if (m2) { start += m2[0].length; start += skip.exec(t.slice(start))[0].length; }
        held = null;
      } else if (held && held.left-- > 0) { date = held.date; start = 0; }
      else { held = null; continue; }

      const rest = t.slice(start), all = amounts(rest);
      const prefix = m ? '' : held.desc + ' ';
      if (!all.length) {
        const d = rest.replace(/\s+/g, ' ').trim();
        if (m && /[a-z]{2}/i.test(d) && !NOISE.test(d)) held = { date, desc: d, left: 2 };
        else if (held && !m) held.desc += ' ' + d;
        continue;
      }
      // Drop amounts that belong to a side panel: a new column of words, then a number
      let n = 1;
      while (n < all.length) {
        const mid = rest.slice(all[n - 1].end, all[n].at).replace(new RegExp(CUR, 'gi'), '');
        if (/^\s*\t\s*[a-z]{2,}/i.test(mid)) break;
        n++;
      }
      const own = all.slice(0, n);
      let pick = own[own.length - 1], side = '';
      const table = cols && (cols.debit || cols.balance);
      if (table) {
        const near = a => {
          const l = xAt(line, start + a.at), r = xAt(line, start + a.end);
          return ['debit', 'credit', 'amount', 'balance'].filter(k => cols[k])
            .map(k => [k, Math.min(Math.abs(cols[k].r - r), Math.abs(cols[k].l - l), Math.abs((cols[k].l + cols[k].r - l - r) / 2))])
            .sort((a, b) => a[1] - b[1])[0][0];
        };
        const cand = own.map(a => [a, near(a)]).filter(x => x[1] !== 'balance');
        if (!cand.length) { held = null; continue; }
        [pick, side] = cand[cand.length - 1];
      }
      let desc = (prefix + rest.slice(0, table ? pick.at : own[0].at === pick.at || rest.slice(0, own[0].at).trim() ? own[0].at : pick.at))
        .replace(/\s+/g, ' ').trim();
      held = null;
      if (cols && cols.points) desc = desc.replace(/\s+[-+]?\s?\d{1,5}$/, '');
      desc = desc.replace(/^[A-Z0-9]*\d[A-Z0-9]{7,}\s+(?=\S)/, '').replace(new RegExp(`\\s*(${CUR}|[+|])\\s*$`, 'i'), '').trim();
      if (!/[a-z]{2}/i.test(desc) || NOISE.test(desc) || !pick.c) continue;
      rows.push({ date, raw: desc, c: pick.c, neg: pick.neg, plus: pick.plus, cr: pick.cr || side === 'credit', dr: pick.dr || side === 'debit', section });
    }

    // Some Indian statements draw the rupee sign with a font whose text reads "C" or "`"
    const odd = rows.filter(r => / [C`]$/.test(r.raw));
    if (rows.length > 3 && odd.length > rows.length * 0.6) { for (const r of odd) r.raw = r.raw.slice(0, -2).trim(); if (!cur) cur = 'INR'; }

    if (!rows.some(r => /interest/i.test(r.raw))) for (const i of interest) rows.push({ date: '', raw: i.raw, c: i.c, dr: true, section: '' });

    // Which sign means "money back"?
    const plusIsCredit = rows.some(r => r.plus) && !rows.some(r => r.neg);
    const judged = rows.filter(r => !r.cr && !r.dr && !PAYMENT.test(r.raw));
    const flipped = judged.length > 2 && judged.filter(r => r.neg).length > judged.length * 0.6;
    const dates = finishDates(rows.map(r => r.date), text, cur);
    const txns = rows.map((r, i) => {
      let credit;
      if (r.cr) credit = true;
      else if (r.dr) credit = false;
      else if (flipped) credit = !r.neg;
      else credit = r.neg || (plusIsCredit && r.plus) || (r.section === 'credit' && !/\b(fee|interest)\b/i.test(r.raw));
      return { id: i, date: dates[i], raw: r.raw, cents: credit ? -r.c : r.c, payment: credit && PAYMENT.test(r.raw) };
    });
    return { txns, currency: cur, flipped, text, chars: text.replace(/\s/g, '').length, check: reconcile(text, txns) };
  }

  function finishDates(list, text, cur) {
    const raw = list.map(d => d ? rawDate(d) : null);
    const pairs = raw.filter(r => r && r.a);
    let dmy = cur !== 'USD' && cur !== '';
    if (pairs.some(r => r.dot) || pairs.some(r => r.a > 12)) dmy = true;
    else if (pairs.some(r => r.b > 12)) dmy = false;
    const full = [];                                       // dated text elsewhere fixes the year
    for (const m of text.matchAll(new RegExp(`(?<![\\d/.-])(${DATE})(?![\\d/])`, 'gi'))) {
      const r = norm(rawDate(m[1]));
      if (r && r.y) full.push(r);
    }
    function norm(r) {
      if (!r) return null;
      const o = r.a ? { y: r.y, m: dmy ? r.b : r.a, d: dmy ? r.a : r.b } : { ...r };
      if (o.y && o.y < 100) o.y += 2000;
      if (!(o.m >= 1 && o.m <= 12 && o.d >= 1 && o.d <= 31) || (o.y && (o.y < 2000 || o.y > 2099))) return null;
      return o;
    }
    const years = {};
    for (const f of full) years[f.y] = (years[f.y] || 0) + 1;
    const top = +(Object.entries(years).sort((a, b) => b[1] - a[1] || b[0] - a[0])[0] || [0])[0];
    const months = new Set(raw.map(norm).filter(Boolean).map(r => r.m));
    const wraps = months.has(12) && months.has(1);
    const y1 = full.some(f => f.y === top + 1) ? top + 1 : top;
    return raw.map(r => {
      const o = norm(r);
      if (!o) return '';
      let y = o.y || top;
      if (!o.y && wraps && top) y = o.m >= 7 ? y1 - (years[y1 - 1] || y1 === top ? 1 : 0) : y1;
      const p = n => String(n).padStart(2, '0');
      return `${y || '0000'}-${p(o.m)}-${p(o.d)}`;
    });
  }

  // Compare what was read with the statement's own printed totals
  function reconcile(text, txns) {
    const flat = text.replace(/[ \t]+/g, ' ');
    const find = re => {
      const out = [];
      for (const m of flat.matchAll(re)) {
        const a = amounts(flat.slice(m.index + m[0].length, m.index + m[0].length + 45).split('\n')[0])[0];
        if (a && !/[a-z]{3}/i.test(flat.slice(m.index + m[0].length, m.index + m[0].length + a.at).replace(/\b(USD|INR|GBP|EUR|CAD|AUD|total)\b/gi, ''))) out.push(a.neg || a.cr ? -a.c : a.c);
      }
      return out;
    };
    const debits = txns.filter(t => t.cents > 0), sum = l => l.reduce((s, t) => s + t.cents, 0);
    const spent = sum(debits), net = sum(txns);
    const fee = sum(debits.filter(t => /\b(fees?|interest)\b/i.test(t.raw)));
    const prev = find(/\b(?:previous|opening|starting|last statement) balance\b/gi), next = find(/\b(?:new|closing|ending|statement) balance\b/gi);
    for (const p of prev) for (const n of next) if (txns.length && p + net === n) return { ok: true, how: 'balance', stated: n, spent };
    const totals = find(/\b(?:total (?:new )?(?:purchases|charges|debits|transactions|spend(?:ing|s)?)|new (?:charges|purchases)|purchases(?:\/| ?(?:and|&) ?)?(?:other )?(?:debits|charges|adjustments)?)(?: this period| for this period)?\b/gi).filter(v => v > 0);
    if (totals.some(v => v === spent || v === spent - fee)) return { ok: true, how: 'purchases', stated: totals.find(v => v === spent || v === spent - fee), spent };
    if (totals.length) {
      const stated = Math.max(...totals);
      return { ok: false, how: 'purchases', stated, spent: spent - fee, gap: stated - (spent - fee) };
    }
    if (prev.length && next.length) return { ok: false, how: 'balance', stated: next[0], spent, gap: next[0] - prev[0] - net };
    return null;
  }

  root.StatementParser = { parse, toLines, amounts, cents, reconcile, PAYMENT };
})(typeof window === 'undefined' ? globalThis : window);
