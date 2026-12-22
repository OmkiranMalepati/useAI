// Sorts transactions into categories and works out where money could be cut.
(function (root) {
  // Order is fixed: it decides both the colour and the place on the pie.
  const CATS = ['Groceries', 'Dining', 'Transport & travel', 'Shopping', 'Health & personal', 'Bills & utilities', 'Entertainment & subscriptions', 'Fees & interest', 'Other'];
  const SKIP = 'Not counted';
  const G = 0, D = 1, T = 2, S = 3, H = 4, B = 5, E = 6, F = 7, O = 8;
  const w = s => new RegExp(`(?<![a-z])(?:${s})`, 'i');

  // First match wins, so specific names sit above general words.
  const RULES = [
    [F, w('(late|annual|foreign|finance|over ?-?limit|cash advance|balance transfer|returned|membership|processing|service|convenience|transaction)[a-z ]* (fee|charge)s?\\b|interest\\b|finance charge|fuel surcharge|[ics]gst\\b|gst\\b|late payment')],
    [D, w('uber ?\\*? ?eats|doordash|dd ?\\*|grubhub|deliveroo|just ?eat|postmates|swiggy(?! ?insta)|zomato|foodpanda|skip ?the ?dishes|menulog|seamless|caviar')],
    [G, w('instacart|swiggy ?insta|blinkit|zepto|bigbasket|whole ?foods|wholefds|trader joe|kroger|safeway|aldi\\b|lidl|tesco|sainsbury|asda|waitrose|morrisons|publix|wegmans|h-?e-?b\\b|costco(?! gas)|wal-?mart|wm supercenter|sam.?s club|food lion|giant eagle|stop ?& ?shop|sprouts|meijer|albertsons|ralphs|dmart|d-?mart|reliance (fresh|smart)|jiomart|more supermarket|loblaws|sobeys|metro grocery|woolworths|coles\\b|carrefour|rewe\\b|edeka|spar\\b|co-?op\\b|marks ?& ?spencer food|ocado|amazon fresh|total wine')],
    [E, w('netflix|spotify|hulu|disney ?(\\+|plus)|hbo|\\bmax\\.com|paramount|peacock|youtube|google ?\\*? ?(one|storage|play)|apple\\.com/bill|itunes|amazon prime|prime video|amzn prime|audible|kindle|hotstar|jio ?cinema|sonyliv|zee5|bookmyshow|openai|chatgpt|claude|anthropic|adobe|microsoft ?\\*|msft|dropbox|icloud|notion|canva|github|linkedin|patreon|substack|nytimes|new york times|wsj|economist|medium\\.com|playstation|xbox|nintendo|steam(games|powered)?\\b|twitch|crunchyroll|cinema|theat(er|re)|amc\\b|regal\\b|cineworld|odeon|pvr\\b|inox\\b|ticketmaster|stubhub|eventbrite|concert|museum|bowl(ing)?\\b|siriusxm|vpn\\b|subscription')],
    [T, w('uber\\b|lyft|ola\\b|olacabs|rapido|grab\\b|bolt\\b|taxi|cab\\b|shell\\b|chevron|exxon|mobil\\b|texaco|bp\\b|esso|arco\\b|sunoco|valero|marathon petro|speedway|costco gas|petrol|fuel|gas station|indian ?oil|iocl|hpcl|bpcl|hindustan petro|bharat petro|parking|parkmobile|toll|e-?zpass|fastag|mta\\b|bart\\b|tfl\\b|transport for london|metro\\b|transit|trainline|amtrak|irctc|railway|rail\\b|delta air|united air|american air|southwest|jetblue|ryanair|easyjet|british airways|lufthansa|emirates|indigo\\b|air india|vistara|airlines?|airways|airbnb|vrbo|booking\\.com|expedia|agoda|makemytrip|mmt\\b|goibibo|cleartrip|hotels?\\b|marriott|hilton|hyatt|oyo\\b|hertz|avis\\b|enterprise rent|jiffy lube|car ?wash|autozone')],
    [H, w('cvs|walgreens|rite aid|boots\\b|superdrug|pharmac|chemist|apollo|1mg|netmeds|pharmeasy|doctor|dental|dentist|clinic|hospital|medical|health|optical|optic|vision|gym\\b|fitness|equinox|peloton|cult\\.?fit|yoga|salon|barber|hair|spa\\b|nails?\\b|sephora|ulta\\b|nykaa|vet\\b|veterinary')],
    [B, w('comcast|xfinity|verizon|at&t|att\\b|t-?mobile|vodafone|airtel|jio\\b|bsnl|o2\\b|ee limited|ee ltd|bt group|virgin media|sky\\b|spectrum|cox comm|optus|telstra|rogers|bell canada|electric|energy|power\\b|water\\b|sewer|gas (bill|co)|pg&e|con ?ed|national grid|octopus|utility|utilities|bescom|tata power|adani|insurance|geico|state farm|allstate|progressive|lic\\b|policybazaar|rent\\b|mortgage|council tax|internet|broadband|telecom|mobile bill|recharge')],
    [D, w('starbucks|dunkin|costa\\b|pret\\b|caffe|cafe|café|coffee|peet.?s|blue bottle|tim hortons|chaayos|chai\\b|barista|mcdonald|burger|kfc\\b|taco|chipotle|subway\\b|wendy|domino|pizza|papa john|panera|chick-?fil|five guys|shake shack|sweetgreen|nando|greggs|wagamama|panda express|popeyes|olive garden|restaurant|ristorante|bistro|grill|diner|kitchen|bakery|sushi|ramen|noodle|thai\\b|bbq|steak|eatery|tavern|pub\\b|bar\\b|brew|tst ?\\*|dhaba|biryani|haldiram|food')],
    [S, w('amazon|amzn|ebay|etsy|target|best ?buy|apple store|apple\\b|ikea|home depot|lowe.?s|wayfair|macy|nordstrom|kohl|tj ?maxx|marshalls|ross\\b|gap\\b|old navy|zara|h ?& ?m\\b|uniqlo|nike|adidas|asos|shein|temu|aliexpress|flipkart|myntra|ajio|meesho|croma|reliance (digital|trends)|decathlon|primark|argos|john lewis|currys|next\\b|marks ?& ?spencer|lululemon|gamestop|barnes ?& ?noble|book ?(store|shop)|waterstones|dollar (tree|general)|shopify|shop\\b|store\\b|mall\\b|boutique|clothing|fashion|shoes|jewel|furniture|electronics')],
    [G, w('grocer|supermarket|super ?market|market\\b|mart\\b|butcher|produce|farms?\\b|liquor|wine')],
  ];

  const DELIVERY = w('uber ?\\*? ?eats|doordash|dd ?\\*|grubhub|deliveroo|just ?eat|postmates|swiggy|zomato|foodpanda|skip ?the ?dishes|menulog|seamless|caviar');
  const COFFEE = w('starbucks|dunkin|costa\\b|pret\\b|caffe|cafe|café|coffee|peet.?s|blue bottle|tim hortons|chaayos|chai\\b|barista');
  const RIDES = w('uber\\b|lyft|ola\\b|olacabs|rapido|grab\\b|bolt\\b|taxi|cab\\b');

  function categorize(raw) {
    for (const [c, re] of RULES) if (re.test(raw)) return CATS[c];
    return CATS[O];
  }

  // Same shop, different store numbers and references -> one name
  function merchant(raw) {
    let s = raw.replace(/^(sq|tst|pp|paypal|sp|py|upi)\s?[*-]\s?/i, '').replace(/^(pos|debit|purchase|card)\s+(purchase|debit|payment)?\s*/i, m => /\S/.test(raw.slice(m.length)) ? '' : m);
    s = s.replace(/\*[A-Z0-9]*\d[A-Z0-9]*/gi, '').replace(/\s#?\d[\d-]{2,}.*$/, '').replace(/\s#\s?\d+.*$/, '').replace(/\s{2,}/g, ' ').trim() || raw;
    if (s === s.toUpperCase()) s = s.toLowerCase().replace(/(^|[\s*/&.-])([a-z])/g, (m, a, b) => a + b.toUpperCase()).replace(/\.(Com|In|Co|Uk)\b/g, x => x.toLowerCase());
    return s.slice(0, 48);
  }
  const key = t => t.name.toLowerCase().replace(/[^a-z]/g, '').slice(0, 14) || t.raw.toLowerCase();

  function prepare(txns, saved = {}) {
    return txns.map((t, id) => {
      const o = { ...t, id, name: merchant(t.raw) };
      const own = saved[key(o)];
      o.cat = t.payment ? SKIP : CATS.includes(own) || own === SKIP ? own : categorize(t.raw);
      return o;
    });
  }

  function totals(txns) {
    const by = CATS.map(name => ({ name, cents: 0, count: 0 }));
    for (const t of txns) {
      const c = by[CATS.indexOf(t.cat)];
      if (c) { c.cents += t.cents; if (t.cents > 0) c.count++; }
    }
    const spent = by.reduce((s, c) => s + c.cents, 0);
    const pie = by.reduce((s, c) => s + Math.max(0, c.cents), 0);
    for (const c of by) c.share = pie ? Math.max(0, c.cents) / pie : 0;
    return { by, spent };
  }

  // Every transaction falls in at most one bucket, so savings never count twice.
  function bucket(t) {
    switch (t.cat) {
      case CATS[F]: return 'fees';
      case CATS[E]: return 'subs';
      case CATS[D]: return DELIVERY.test(t.raw) ? 'delivery' : COFFEE.test(t.raw) ? 'coffee' : 'dining';
      case CATS[T]: return RIDES.test(t.raw) ? 'rides' : null;
      case CATS[S]: return 'shopping';
    }
    return null;
  }
  const TIPS = {
    fees: ['Stop paying fees and interest', 100, () => 'You get nothing for this money. Paying the full balance by autopay ends interest and late fees; ask the bank to refund a first late fee.'],
    subs: ['Prune entertainment and subscriptions', 50, x => `${x.list}. Keep the ones you used this month and cancel or pause the rest.`],
    delivery: ['Order less delivery', 50, x => `${x.n} ${x.n === 1 ? 'order' : 'orders'} averaging ${x.avg}. Collecting or cooking instead also saves the fees and tips.`],
    coffee: ['Make more coffee at home', 50, x => `${x.n} ${x.n === 1 ? 'visit' : 'visits'} averaging ${x.avg}.`],
    dining: ['Eat out a little less', 25, x => `${x.n} ${x.n === 1 ? 'meal' : 'meals'} averaging ${x.avg}. The most went to ${x.top}.`],
    rides: ['Swap some rides', 30, x => `${x.n} ${x.n === 1 ? 'ride' : 'rides'} averaging ${x.avg}. Replace the short ones with transit, a bike or a walk.`],
    shopping: ['Put a pause on shopping', 25, x => `${x.n} ${x.n === 1 ? 'purchase' : 'purchases'}, the most at ${x.top}. Wait 48 hours before buying anything you did not plan.`],
  };

  function cuts(txns, fmt) {
    const b = {};
    for (const t of txns) { const k = bucket(t); if (k) (b[k] ||= []).push(t); }
    return Object.entries(b).map(([id, l]) => {
      const cents = l.reduce((s, t) => s + t.cents, 0), buys = l.filter(t => t.cents > 0), shops = {};
      for (const t of l) shops[t.name] = (shops[t.name] || 0) + t.cents;
      const rank = Object.entries(shops).filter(s => s[1] > 0).sort((a, z) => z[1] - a[1]);
      if (cents <= 0 || !buys.length || !rank.length) return null;
      const [title, pct, say] = TIPS[id];
      const list = rank.slice(0, 4).map(r => `${r[0]} ${fmt(r[1])}`).join(', ') + (rank.length > 4 ? ` and ${rank.length - 4} more` : '');
      return { id, title, pct, cents, why: say({ n: buys.length, avg: fmt(Math.round(buys.reduce((s, t) => s + t.cents, 0) / buys.length)), top: `${rank[0][0]} (${fmt(rank[0][1])})`, list }) };
    }).filter(Boolean).sort((a, z) => z.cents * z.pct - a.cents * a.pct);
  }

  function doubles(txns) {
    const seen = {}, out = [];
    for (const t of txns) if (t.cents >= 500 && t.date && t.cat !== SKIP) {
      const k = `${key(t)}|${t.cents}|${t.date}`;
      if (seen[k]) out.push(t);
      seen[k] = 1;
    }
    return out;
  }

  root.Insights = { CATS, SKIP, categorize, merchant, key, prepare, totals, cuts, doubles };
})(typeof window === 'undefined' ? globalThis : window);
