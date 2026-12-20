// Letteroastd : moteur (statique, tout dans le navigateur — rien n'est envoyé).
// LR.read(file) lit l'export .zip de Letterboxd ; LR.demo() fabrique un profil exemple ;
// LR.facts() en tire les chiffres ; LR.script() écrit le parcours (questions + répliques) ;
// LR.score() calcule les six axes et le rang ; LR.verdict() écrit les phrases de la fiche.
// Deux sortes de questions : « perso » (VO, salle ou canapé, watchlist, étranger) qui ne notent rien et colorent
// les répliques et la fiche ; « devine » (tes 5 étoiles, ta décennie, ton hérésie) qui comptent pour l'axe Lucidité.
(() => {
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const clamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));
  const stars = (r) => (r == null ? '' : '★'.repeat(Math.floor(r)) + (r % 1 >= 0.5 ? '½' : ''));
  const yearOk = (y) => /^\d{4}$/.test(String(y || ''));

  // ---------- CSV ----------
  const parseCSV = (text) => {
    const rows = []; let row = [], cur = '', q = false;
    text = text.replace(/\u0000/g, '');
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
      else if (c === '"') q = true;
      else if (c === ',') { row.push(cur); cur = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; }
      else cur += c;
    }
    if (cur || row.length) { row.push(cur); rows.push(row); }
    const head = rows.shift() || [];
    return rows.filter((r) => r.length > 1 || r[0]).map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), r[i] ?? ''])));
  };
  const num = (v) => { const n = parseFloat(v); return isNaN(n) ? null : n; };
  const film = (r) => ({ title: (r.Name || '').trim(), year: (r.Year || '').trim(), uri: r['Letterboxd URI'] || '', rating: num(r.Rating) });

  async function read(file) {
    const zip = await JSZip.loadAsync(file);
    const files = Object.values(zip.files).filter((f) => !f.dir && !/(^|\/)(deleted|orphaned)\//i.test(f.name));
    const get = async (name) => { const f = files.find((x) => x.name.toLowerCase().split('/').pop() === name); return f ? parseCSV(await f.async('string')) : []; };
    const profile = await get('profile.csv');
    const reviews = (await get('reviews.csv')).map((r) => ({ ...film(r), text: (r.Review || '').replace(/<[^>]+>/g, '').trim() })).filter((r) => r.text.length > 4);
    const diary = (await get('diary.csv')).map((r) => ({ ...film(r), rewatch: /^yes$/i.test((r.Rewatch || '').trim()), date: (r['Watched Date'] || r.Date || '').trim(), logged: (r.Date || '').trim() }));
    const ratings = (await get('ratings.csv')).map(film).filter((f) => f.rating != null);
    const watched = (await get('watched.csv')).map(film);
    const watchlist = (await get('watchlist.csv')).map((r) => ({ ...film(r), added: (r.Date || '').trim() }));
    const inDir = (d, n) => files.find((x) => new RegExp(`(^|/)${d}/${n}$`, 'i').test(x.name));
    const likesF = inDir('likes', 'films.csv'), likes = likesF ? parseCSV(await likesF.async('string')).map(film) : [];
    const lists = files.filter((x) => /(^|\/)lists\/[^/]+\.csv$/i.test(x.name)).length;
    const favorites = String(profile[0]?.['Favorite Films'] || '').split(',').map((u) => u.trim()).filter(Boolean);
    if (!diary.length && !ratings.length && !watched.length) throw new Error('empty');
    return { username: profile[0]?.Username || '', diary, ratings, watched, watchlist, reviews, likes, lists, favorites };
  }

  // ---------- panthéon : une sélection de grands classiques (slugs Letterboxd) ----------
  const TOP = ['godfather','the-godfather-part-ii','12-angry-men','schindlers-list','spirited-away','harakiri','seven-samurai','parasite-2019','pulp-fiction','the-dark-knight','fight-club','forrest-gump','inception','goodfellas','the-matrix','one-flew-over-the-cuckoos-nest','se7en','interstellar','city-of-god','the-silence-of-the-lambs','it-s-a-wonderful-life','saving-private-ryan','the-green-mile','life-is-beautiful','star-wars-episode-v-the-empire-strikes-back','back-to-the-future','psycho','the-pianist','leon-the-professional','the-lion-king','gladiator','american-history-x','the-prestige','whiplash-2014','grave-of-the-fireflies','casablanca','modern-times','rear-window','untouchable','alien','apocalypse-now','memento','raiders-of-the-lost-ark','django-unchained','wall-e','the-shining','paths-of-glory','sunset-boulevard','witness-for-the-prosecution','aliens','american-beauty','spider-man-into-the-spider-verse','dr-strangelove-or-how-i-learned-to-stop-worrying-and-love-the-bomb','oldboy','inglourious-basterds','amadeus','coco-2017','toy-story','braveheart','avengers-infinity-war','good-will-hunting','once-upon-a-time-in-the-west','your-name','requiem-for-a-dream','to-kill-a-mockingbird','eternal-sunshine-of-the-spotless-mind','high-and-low','reservoir-dogs','citizen-kane','the-hunt-2012','a-clockwork-orange','taxi-driver','lawrence-of-arabia','amelie','vertigo','scarface-1983','full-metal-jacket','rashomon','l-a-confidential','the-apartment','metropolis','singin-in-the-rain','titanic-1997','the-lord-of-the-rings-the-fellowship-of-the-ring','the-lord-of-the-rings-the-return-of-the-king','the-shawshank-redemption'];
  // second palier : le panthéon des cinéphiles (compte double dans le Bagage)
  const CINE = ['jeanne-dielman-23-quai-du-commerce-1080-bruxelles','stalker','tokyo-story','8-half','persona','in-the-mood-for-love','mulholland-drive','barry-lyndon','la-dolce-vita','breathless','le-samourai','andrei-rublev','mirror','playtime','m','the-passion-of-joan-of-arc','sansho-the-bailiff','ugetsu','late-spring','pierrot-le-fou','contempt','the-400-blows','la-jetee','beau-travail','close-up','taste-of-cherry','yi-yi','a-brighter-summer-day','satantango','werckmeister-harmonies','the-red-shoes','sunrise-a-song-of-two-humans','nosferatu','the-rules-of-the-game','bicycle-thieves','wings-of-desire','paris-texas','chungking-express','ordet','the-seventh-seal','wild-strawberries','cleo-from-5-to-7','the-umbrellas-of-cherbourg','aguirre-the-wrath-of-god','fitzcarraldo','solaris','come-and-see','au-hasard-balthazar','pickpocket','a-man-escaped','eraserhead','portrait-of-a-lady-on-fire','aftersun','perfect-days','drive-my-car','the-mother-and-the-whore','celine-and-julie-go-boating','an-elephant-sitting-still','cache','the-white-ribbon','uncle-boonmee-who-can-recall-his-past-lives','memoria'];
  const slug = (t) => (t || '').toLowerCase().replace(/\(.*?\)/g, '').replace(/[’']/g, '').replace(/&/g, 'and').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-');
  const uriSlug = (u) => { const p = (u || '').split('/').filter(Boolean); return p[p.length - 1] || ''; };
  const inTop = (f) => { const a = slug(f.title), b = uriSlug(f.uri); return TOP.find((t) => t === a || t === b || (t.length > 6 && a.replace(/-/g, '') === t.replace(/-/g, ''))); };
  const inCine = (f) => { const a = slug(f.title), b = uriSlug(f.uri); return CINE.find((t) => t === a || t === b); };
  // navets unanimes : une mauvaise note là-dessus, c'est du bon sens
  const BAD = ['cats-2019','the-matrix-resurrections','fast-x','the-room','disaster-movie','morbius','madame-web','batman-and-robin','catwoman','dragonball-evolution','the-last-airbender','fantastic-four-2015','suicide-squad-2016','artemis-fowl','house-of-gucci','borderlands-2024','joker-folie-a-deux','argylle','the-flash-2023','black-adam','eternals','fifty-shades-of-grey','twilight','transformers-revenge-of-the-fallen','battlefield-earth','movie-43','emoji-movie','the-emoji-movie','space-jam-a-new-legacy','velma','kraven-the-hunter','red-one','the-crow-2024','venom-the-last-dance','snow-white-2025','war-of-the-worlds-2025'];
  const isBad = (f) => { const a = slug(f.title), b = uriSlug(f.uri); return BAD.includes(a) || BAD.includes(b) || BAD.includes(`${a}-${f.year}`); };
  const pretty = (s) => s.replace(/-\d{4}$/, '').split('-').map((w) => (w.length > 2 || /^(i|ii)$/.test(w) ? w[0].toUpperCase() + w.slice(1) : w)).join(' ').replace(/^./, (c) => c.toUpperCase());

  // ---------- les chiffres ----------
  function facts(raw) {
    const key = (f) => (f.uri ? uriSlug(f.uri) : `${slug(f.title)}-${f.year}`);
    const seen = new Map();
    for (const f of [...raw.watched, ...raw.ratings, ...raw.diary]) if (f.title) seen.set(key(f), { ...seen.get(key(f)), ...f });
    const films = [...seen.values()];
    const rated = raw.ratings.length ? raw.ratings : raw.diary.filter((f) => f.rating != null);
    const R = rated.map((f) => f.rating);
    const avg = R.length ? R.reduce((a, b) => a + b, 0) / R.length : null;
    const five = rated.filter((f) => f.rating === 5).length;
    // décennies
    const dec = {}; for (const f of films) if (yearOk(f.year)) { const d = `${f.year.slice(0, 3)}0`; dec[d] = (dec[d] || 0) + 1; }
    const decs = Object.entries(dec).sort((a, b) => b[1] - a[1]);
    const dated = films.filter((f) => yearOk(f.year));
    const oldest = dated.sort((a, b) => a.year - b.year)[0] || null;
    // panthéon
    const top = films.filter(inTop), topSlugs = new Set(top.map(inTop));
    const heresy = rated.filter((f) => inTop(f) && f.rating <= 2.5).sort((a, b) => a.rating - b.rating)[0] || null;
    const topLoved = rated.filter((f) => inTop(f) && f.rating >= 4);
    const unseenTop = TOP.filter((t) => !topSlugs.has(t));
    // journal : revisionnages, marathons, rythme
    const rw = {}; for (const f of raw.diary) if (f.rewatch) rw[key(f)] = { f, n: (rw[key(f)]?.n || 0) + 1 };
    const rewatch = Object.values(rw).sort((a, b) => b.n - a.n)[0] || null;
    const days = {}; for (const f of raw.diary) if (/^\d{4}-\d{2}-\d{2}$/.test(f.date)) (days[f.date] = days[f.date] || []).push(f);
    const binge = Object.entries(days).sort((a, b) => b[1].length - a[1].length)[0] || null;
    const ds = Object.keys(days).sort(), last = ds.length ? new Date(ds[ds.length - 1]) : null;
    const yearAgo = last ? new Date(last.getTime() - 365 * 864e5) : null;
    const lastYear = last ? raw.diary.filter((f) => f.date && new Date(f.date) > yearAgo).length : 0;
    const perMonth = lastYear / 12;
    const now = new Date().getFullYear();
    const recent = dated.length ? dated.filter((f) => +f.year >= now - 3).length / dated.length : 0;
    // critiques
    const harsh = raw.reviews.filter((r) => r.rating != null && r.rating <= 2).sort((a, b) => a.rating - b.rating);
    const hot = harsh[0] || raw.reviews.sort((a, b) => b.text.length - a.text.length)[0] || null;
    // dispersion des notes, parts d'extrêmes, variété des décennies (entropie), longueur des critiques
    const sd = R.length > 1 ? Math.sqrt(R.reduce((a, r) => a + (r - avg) ** 2, 0) / R.length) : 0;
    const low = R.length ? R.filter((r) => r <= 2).length / R.length : 0, high = R.length ? R.filter((r) => r >= 4.5).length / R.length : 0;
    const nd = decs.reduce((a, x) => a + x[1], 0), H = nd ? -decs.reduce((a, [, c]) => a + (c / nd) * Math.log(c / nd), 0) : 0;
    const old = dated.length ? dated.filter((f) => +f.year < 1970).length / dated.length : 0;
    const revLen = raw.reviews.length ? raw.reviews.reduce((a, r) => a + r.text.length, 0) / raw.reviews.length : 0;
    // journal daté : années, jours de la semaine ; note la plus fréquente
    const dd = raw.diary.filter((f) => /^\d{4}-\d{2}-\d{2}$/.test(f.date) && f.title);
    const yc = {}; dd.forEach((f) => { const y = f.date.slice(0, 4); yc[y] = (yc[y] || 0) + 1; });
    const wd = Array(7).fill(0); dd.forEach((f) => wd[new Date(f.date + 'T12:00').getDay()]++);
    const rc = {}; R.forEach((r) => (rc[r] = (rc[r] || 0) + 1));
    // --- analyses ajoutées (20/12) ---
    // histogramme des notes par demi-étoile (½ → 5), part des demi-étoiles utilisées
    const hist = Array.from({ length: 10 }, (_, k) => R.filter((r) => Math.abs(r - (k + 1) / 2) < 0.01).length);
    const halves = R.length ? R.filter((r) => r % 1).length / R.length : 0;
    // canon : part du panthéon vue
    const canon = top.length / TOP.length;
    // âge moyen de ton cinéma
    const avgYear = dated.length ? Math.round(dated.reduce((a, f) => a + +f.year, 0) / dated.length) : null;
    const newest = [...dated].sort((a, b) => b.year - a.year)[0] || null;
    // plus longue série de jours d'affilée avec au moins un film
    let streak = 0, run = 0, prev = null, streakEnd = null;
    for (const d of ds) { const t = new Date(d + 'T12:00').getTime(); run = prev != null && Math.round((t - prev) / 864e5) === 1 ? run + 1 : 1; if (run > streak) { streak = run; streakEnd = d; } prev = t; }
    // régularité : mois actifs sur les 24 derniers mois du journal
    const mset = new Set(dd.map((f) => f.date.slice(0, 7)));
    let active = 0; if (last) for (let k = 0; k < 24; k++) { const m = new Date(last.getFullYear(), last.getMonth() - k, 1); if (mset.has(`${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}`)) active++; }
    // mois de l'année préféré
    const mo = Array(12).fill(0); dd.forEach((f) => mo[+f.date.slice(5, 7) - 1]++);
    // décennie la mieux notée et la plus maltraitée (au moins 5 films notés)
    const dr = {}; for (const f of rated) if (yearOk(f.year)) { const d = `${f.year.slice(0, 3)}0`; (dr[d] = dr[d] || []).push(f.rating); }
    const decAvg = Object.entries(dr).filter(([, v]) => v.length >= 5).map(([d, v]) => [d, v.reduce((a, b) => a + b, 0) / v.length, v.length]).sort((a, b) => b[1] - a[1]);
    // tendance : films de la dernière année complète du journal contre celle d'avant
    const ly = last ? String(last.getFullYear() - 1) : null, trend = ly && yc[ly] && yc[String(+ly - 1)] ? yc[ly] / yc[String(+ly - 1)] : null;
    // films de la watchlist pour un film vu
    const wlRatio = films.length ? raw.watchlist.length / films.length : 0;
    // --- analyses du 20/12 (rédac validée) ---
    const cine = films.filter(inCine).length;
    const massacred = rated.filter((f) => inTop(f) && f.rating <= 2.5);
    const favIds = (raw.favorites || []).map((u) => u.split('/').filter(Boolean).pop()).filter(Boolean);
    const favs = favIds.length ? rated.filter((f) => f.uri && favIds.includes(uriSlug(f.uri))) : [];
    const favLow = favs.filter((f) => f.rating < 5).sort((a, b) => a.rating - b.rating)[0] || null;
    const rmap = new Map(rated.map((f) => [key(f), f]));
    const guilty = (raw.likes || []).map((f) => rmap.get(key(f))).filter((f) => f && f.rating <= 2).sort((a, b) => a.rating - b.rating)[0] || null;
    const delays = raw.diary.filter((f) => /^\d{4}-\d{2}-\d{2}$/.test(f.date) && /^\d{4}-\d{2}-\d{2}$/.test(f.logged || '')).map((f) => (new Date(f.logged) - new Date(f.date)) / 864e5).filter((d) => d >= 0).sort((a, b) => a - b);
    const logDelay = delays.length >= 10 ? delays[Math.floor(delays.length / 2)] : 0;
    const wlOld = (raw.watchlist || []).filter((f) => /^\d{4}/.test(f.added || '')).sort((a, b) => a.added.localeCompare(b.added))[0] || null;
    // pire note : on ne s'en moque que si le film est réputé bon (panthéon) ; un navet unanime, on est d'accord avec toi
    const famous = rated.filter((f) => (inTop(f) || inCine(f)) && f.rating <= 1.5).sort((a, b) => a.rating - b.rating)[0] || null;
    const flop = rated.filter((f) => isBad(f) && f.rating <= 1.5).sort((a, b) => a.rating - b.rating)[0] || null;
    const worst = famous;
    const Rs = [...R].sort((a, b) => a - b), minR = Rs.length ? Rs[0] : null, maxR = Rs.length ? Rs[Rs.length - 1] : null;
    const q10 = Rs.length ? Rs[Math.floor(Rs.length * 0.1)] : null, q90 = Rs.length ? Rs[Math.floor(Rs.length * 0.9)] : null;
    return {
      favFilms: favs, killer: raw.reviews.filter((r) => r.rating != null && r.text.length >= 12 && r.text.length <= 170).sort((a, b) => a.rating - b.rating || a.text.length - b.text.length)[0] || null,
      flop, cine, massacred, favLow, guilty, logDelay, wlOld, worst, minR, maxR, q10, q90, lists: raw.lists || 0,
      hist, halves, canon, avgYear, newest, streak, streakEnd, active, months: mo, decAvg, trend, lastYearLabel: ly, wlRatio, nRated: R.length,
      years: Object.entries(yc).sort((a, b) => b[1] - a[1]), weekdays: wd, modeR: Object.entries(rc).sort((a, b) => b[1] - a[1]).map(([r, c]) => [+r, c]), dated: dd,
      sd, low, high, entropy: H / Math.log(12), old, revLen,
      username: raw.username, total: films.length, rated: rated.length, avg, five, decs, oldest, top: top.length, heresy, topLoved, unseenTop,
      rewatch, rewatches: raw.diary.filter((f) => f.rewatch).length, diary: raw.diary.length, binge: binge && binge[1].length >= 3 && binge[1].length <= 9 ? { date: binge[0], films: binge[1] } : null,
      perMonth, watchlist: raw.watchlist.length, recent, reviews: raw.reviews.length, hot,
      // pour l'affiche : tes critiques écrites (les plus longues d'abord) et tes films à 5 étoiles
      revs: raw.reviews.filter((r) => r.text && r.text.trim()).sort((a, b) => b.text.length - a.text.length), fives: rated.filter((f) => f.rating === 5).map((f) => f.title),
      duels: duelPairs(rated),
      // étagère du vidéoclub : tes films (les mieux notés d'abord, puis le reste), pour les tranches de cassettes
      shelf: shuffle([...rated].sort((a, b) => b.rating - a.rating).slice(0, 60)).slice(0, 40).map((f) => ({ title: f.title, year: f.year, rating: f.rating })),
    };
  }
  function duelPairs(rated) {
    const by = {}; for (const f of rated) if (f.rating >= 3.5) (by[f.rating] = by[f.rating] || []).push(f);
    const out = [];
    for (const r of Object.keys(by).sort((a, b) => b - a)) { const m = shuffle([...by[r]]); for (let i = 0; i + 1 < m.length && out.length < 2; i += 2) if (m[i].title !== m[i + 1].title) out.push([m[i], m[i + 1]]); }
    return shuffle(out);
  }

  // ---------- le parcours (rédaction validée le 20/12) ----------
  // étape : { kind: 'say' | 'choice' | 'slider' | 'duel', id, text, options?, reply?(v) } ; reply renvoie la réplique affichée après le choix
  // Ton : oral, on vanne la personne, une idée par réplique. Chaque partie tire ses variantes au hasard.
  // La version anglaise est provisoire (traduction à reprendre).
  const HERESY = {
    'godfather': ['Tu vas te réveiller avec une tête de cheval dans ton lit.', 'You\'re going to wake up with a horse\'s head in your bed.'],
    'pulp-fiction': ['Samuel L. Jackson veut te réciter un passage de la Bible. Bonne chance.', 'Samuel L. Jackson would like to read you a Bible passage. Good luck.'],
    'the-dark-knight': ['Why so serious ? Ah si, toi t\'es sérieux.', 'Why so serious? Oh right, you are.'],
    'fight-club': ['Première règle : on ne parle pas de ta note.', 'First rule: we don\'t talk about your rating.'],
    'forrest-gump': ['Cours, Forrest, cours. Loin de toi.', 'Run, Forrest, run. Away from you.'],
    'inception': ['Même dans un rêve, ton avis serait nul.', 'Even in a dream, your take would be bad.'],
    'the-matrix': ['T\'as pris la pilule bleue, toi.', 'You took the blue pill.'],
    'se7en': ['Qu\'est-ce qu\'il y a dans la boîte ? Ton goût.', 'What\'s in the box? Your taste.'],
    'interstellar': ['Murph, il a mis {r} à Interstellar. Reviens.', 'Murph, they gave Interstellar {r}. Come back.'],
    'the-silence-of-the-lambs': ['Même Hannibal trouve ça de mauvais goût.', 'Even Hannibal finds that tasteless.'],
    'the-green-mile': ['John Coffey a pris toute la misère du monde. Pas ta note, faut pas abuser.', 'John Coffey took all the world\'s pain. Not your rating, let\'s not push it.'],
    'saving-private-ryan': ['Il faut sauver le soldat Ryan. Toi, on te laisse.', 'We save Private Ryan. You, we leave behind.'],
    'the-lion-king': ['Mufasa est mort une deuxième fois.', 'Mufasa just died a second time.'],
    'gladiator': ['Avec toi, on est pas entertained du tout.', 'Are you not entertained? Clearly not.'],
    'whiplash-2014': ['Not quite my tempo.', 'Not quite my tempo.'],
    'back-to-the-future': ['Doc, faut repartir en arrière effacer cette note.', 'Doc, we need to go back and delete that rating.'],
    'star-wars-episode-v-the-empire-strikes-back': ['J\'aurais honte d\'être ton père, moi.', 'I\'d be ashamed to be your father.'],
    'titanic-1997': ['Même sur la porte, y\'avait pas de place pour toi.', 'Even on the door, there was no room for you.'],
    'the-lord-of-the-rings-the-fellowship-of-the-ring': ['Tu ne passeras pas.', 'You shall not pass.'],
    'the-lord-of-the-rings-the-return-of-the-king': ['Tu ne passeras pas.', 'You shall not pass.'],
    'the-shawshank-redemption': ['Andy a creusé vingt ans pour échapper à des gens comme toi.', 'Andy dug for twenty years to get away from people like you.'],
    'spirited-away': ['T\'aurais fini en cochon chez Yubaba, toi.', 'You\'d have ended up a pig at Yubaba\'s.'],
    'parasite-2019': ['T\'as l\'odeur du sous-sol, toi.', 'You smell like the basement.'],
    'the-shining': ['Here\'s Johnny ! Et il a ta note entre les mains.', 'Here\'s Johnny! And he\'s holding your rating.'],
    'goodfellas': ['Tu me trouves drôle ? Drôle comment ?', 'Funny how? Funny like a clown?'],
    'alien': ['Dans l\'espace, personne ne t\'entendra justifier cette note.', 'In space, no one can hear you justify that rating.'],
  };
  const DECADE = {
    1920: ['Toi, t\'as une moustache fine et un haut-de-forme, avoue.', 'You\'ve got a pencil moustache and a top hat, admit it.'],
    1930: ['Toi, t\'as une moustache fine et un haut-de-forme, avoue.', 'You\'ve got a pencil moustache and a top hat, admit it.'],
    1940: ['Bogart, la clope au bec, le trench. Tu fumes même pas, mais t\'as le trench.', 'Bogart, cigarette, trench coat. You don\'t even smoke, but you\'ve got the coat.'],
    1950: ['Banane gominée, juke-box et milkshake à deux pailles.', 'Greased quiff, jukebox and a milkshake with two straws.'],
    1960: ['Pattes d\'eph et Nouvelle Vague. Tu dis « Godard » en roulant les R.', 'Flares and the French New Wave. You say "Godard" with a rolled R.'],
    1970: ['Moustache, col pelle à tarte, et pour toi Le Parrain c\'est un film de famille.', 'Moustache, huge collars, and The Godfather is a family film to you.'],
    1980: ['Épaulettes, VHS rembobinées au crayon et Retour vers le futur en boucle.', 'Shoulder pads, VHS rewound with a pencil and Back to the Future on loop.'],
    1990: ['Tamagotchi, cartes Pokémon, et t\'as encore un poster de Titanic quelque part.', 'Tamagotchi, Pokémon cards, and a Titanic poster still somewhere.'],
    2000: ['Linkin Park dans le MP3, Tony Hawk sur la PS2 et la mèche sur l\'œil.', 'Linkin Park on the MP3, Tony Hawk on the PS2 and the side fringe.'],
    2010: ['Marvel tous les six mois, le dab en soirée et tu dis swag toutes les deux phrases.', 'Marvel every six months, dabbing at parties, saying swag every other sentence.'],
    2020: ['Tu mates tout en ×1,5 et tu écris « absolute cinéma » sous les edits TikTok phonk.', 'You watch everything at 1.5× and comment "absolute cinema" under phonk edits.'],
  };
  function script(F, lang) {
    const L = (fr, en) => (lang === 'en' ? en : fr);
    const V = (...xs) => pick(xs.filter(Boolean)); // une variante au hasard : chaque partie se rejoue différemment
    const n = (v) => v.toLocaleString(lang === 'en' ? 'en-GB' : 'fr-FR');
    const nd = (v, d = 1) => v.toLocaleString(lang === 'en' ? 'en-GB' : 'fr-FR', { maximumFractionDigits: d, minimumFractionDigits: d });
    const date = (d) => new Date(d).toLocaleDateString(lang === 'en' ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'long' });
    const dateY = (d) => new Date(d).toLocaleDateString(lang === 'en' ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
    const st = (r) => (r == null ? '' : r === 0.5 ? L('½ étoile', '½ star') : r === 1 ? L('1 étoile', '1 star') : `${stars(r)}`);
    // réserve des bonnes réponses : jamais deux fois la même phrase dans une partie
    const GOOD = shuffle([L('Bonne mémoire. Tu triches ou quoi ?', 'Good memory. Are you cheating?'), L('Ok, t\'as révisé avant de venir.', 'Okay, you revised before coming.'),
      L('Bien vu. Tu passes trop de temps sur Letterboxd, toi.', 'Spot on. You spend way too much time on Letterboxd.'), L('Ouais. Flippant que tu saches ça.', 'Yep. Creepy that you know that.')]);
    let gi = 0; const good = () => GOOD[gi++ % GOOD.length];
    const S = [];
    S.push({ kind: 'say', text: V(L(`${n(F.total)} films. Ok. J'ai des questions.`, `${n(F.total)} films. Okay. I have questions.`),
      F.worst ? L(`${n(F.total)} films, dont ${F.worst.title} à ${st(F.worst.rating)}. Ça commence bien.`, `${n(F.total)} films, including ${F.worst.title} at ${st(F.worst.rating)}. Off to a great start.`) : null,
      F.flop ? L(`${n(F.total)} films. ${F.flop.title} à ${st(F.flop.rating)} : là-dessus, on est d'accord. Pour le reste, on va voir.`, `${n(F.total)} films. ${F.flop.title} at ${st(F.flop.rating)}: fair enough. The rest, we'll see.`) : null) });

    // --- bloc 1 : questions perso ---
    S.push({ kind: 'choice', id: 'vo', text: L('Un film étranger, tu le mates comment ?', 'A foreign film, how do you watch it?'),
      options: [{ v: 'vo', label: L('En VO', 'Subtitled') }, { v: 'vf', label: L('En VF', 'Dubbed') }],
      reply: (v) => (v === 'vo' ? V(L('Ça va, arrête de maxer.', 'Alright, calm down.'), L('VO, évidemment. Ça se voit que tu dis « Pa-ra-saï-teu » avec l\'accent coréen en soirée, toi.', 'Subtitles, obviously. You\'re the one saying "Parasite" in a Korean accent at parties.'))
        : V(L('« Je s\'appelle Groot. » Voilà, c\'est ça ta vie à toi.', '"I am Groot." That\'s your life, right there.'), L('T\'as entendu Parasite doublé ? Dégage de là.', 'Have you heard Parasite dubbed? Get out.'))) });
    S.push({ kind: 'choice', id: 'place', text: L('Tu mates tes films où, surtout ?', 'Where do you mostly watch your films?'),
      options: [{ v: 'salle', label: L('Au ciné', 'At the cinema') }, { v: 'canape', label: L('Sur le canapé', 'On the couch') }, { v: 'tel', label: L('Sur mon tel', 'On my phone') }],
      reply: (v) => ({
        salle: V(L('Celui qui met ses pieds qui puent sur le siège de devant, c\'est toi ?', 'The one with smelly feet on the seat in front, that\'s you?'), L('14 € la place, 9 € le pop-corn. T\'es milliardaire, en fait.', '£14 a ticket, £9 popcorn. You\'re a billionaire, basically.')),
        canape: V(L('Et Netflix te demande toutes les deux heures si tu veux passer l\'intro, on sait.', 'And Netflix asks you every two hours if you want to skip the intro, we know.'), L('Canapé, plaid, et t\'es plus sur TikTok que devant le film. On connaît.', 'Couch, blanket, and more TikTok than film. We know.')),
        tel: V(L('Alors toi, va te faire soigner, hein.', 'Okay, you need help.'), L('Luminosité à 20 % dans le métro, supplément odeur de transpi. J\'espère qu\'on se croisera jamais.', '20% brightness on the tube, extra sweat smell. I hope we never meet.')) })[v] });
    S.push({ kind: 'choice', id: 'popcorn', text: L('Pop-corn ?', 'Popcorn?'),
      options: [{ v: 'sale', label: L('Salé', 'Salted') }, { v: 'sucre', label: L('Sucré', 'Sweet') }, { v: 'rien', label: L('Rien', 'None') }],
      reply: (v) => ({ sale: V(L('Bon choix. Pour une fois.', 'Good call. For once.'), L('Ok, t\'es pas complètement perdu.', 'Okay, you\'re not completely lost.')),
        sucre: V(L('T\'as quel âge, 8 ans ?', 'What are you, eight?'), L('Beurk.', 'Gross.')),
        rien: V(L('Économie, économie, la team !', 'Saving money, team!'), L('Ah ouais, t\'es fauché, toi.', 'Oh right, you\'re broke.')) })[v] });
    S.push({ kind: 'choice', id: 'credits', text: L('Le générique de fin, tu…', 'The end credits, you…'),
      options: [{ v: 'tout', label: L('Restes jusqu\'au bout', 'Stay till the end') }, { v: 'scene', label: L('Attends la scène cachée', 'Wait for the post-credits scene') }, { v: 'coupe', label: L('Coupes direct', 'Turn it off straight away') }],
      reply: (v) => ({ tout: L('Même pour lire « Directeur de la cantine : Gérard » ?', 'Even to read "Catering manager: Gerald"?'),
        scene: L('Marvel t\'a dressé comme un bon toutou. C\'est bien !', 'Marvel trained you like a good doggy. Good boy!'),
        coupe: L('Hop, lumière, manteau, sortie. Les 400 techos te remercient.', 'Lights, coat, out. The 400 crew members thank you.') })[v] });
    S.push({ kind: 'choice', id: 'long', text: L('Un film de 3 h 20 ce soir, chaud ?', 'A 3 h 20 film tonight, up for it?'),
      options: [{ v: 'oui', label: L('Grave', 'Hell yes') }, { v: 'deux', label: L('En deux fois', 'In two goes') }, { v: 'non', label: L('Avec un entracte alors', 'Only with an intermission') }],
      reply: (v) => ({ oui: L('Toi, Le Seigneur des anneaux version longue, tu le fais d\'une traite. Et les trois à la suite. Va te laver.', 'You do the extended Lord of the Rings in one go. All three, back to back. Go take a shower.'),
        deux: L('Un film en deux épisodes. Tu veux pas une coupure pub au milieu, aussi ?', 'A film in two episodes. Want an ad break in the middle too?'),
        non: V(L('Dis-le si t\'as pas le cardio.', 'Just say you don\'t have the stamina.'), L('Tu veux pas faire une sieste aussi, gros bébé ?', 'Want a nap too, big baby?')) })[v] });
    S.push({ kind: 'choice', id: 'spoil', text: L('Avant un film, tu lis le résumé ?', 'Before a film, do you read the plot?'),
      options: [{ v: 'tout', label: L('Tout, j\'aime pas les surprises', 'All of it, I hate surprises') }, { v: 'jamais', label: L('Jamais, même pas la bande-annonce', 'Never, not even the trailer') }],
      reply: (v) => (v === 'tout' ? L('Dark Vador, c\'est le père de Luke. Ça te va comme ça ?', 'Darth Vader is Luke\'s father. Happy now?')
        : V(L('Les bandes-annonces spoilent tout de toute façon.', 'Trailers spoil everything anyway.'), L('Un vrai. Ça se fait rare.', 'A real one. Rare these days.'), L('Mytho. Mais ok, je te le compte.', 'Liar. But fine, I\'ll count it.'))) });
    if (F.watchlist) S.push({ kind: 'choice', id: 'wl', text: L(`Ta watchlist, ${n(F.watchlist)} films. Pour toi c'est…`, `Your watchlist: ${n(F.watchlist)} films. To you, it's…`),
      options: [{ v: 'plan', label: L('Un programme', 'A plan') }, { v: 'grave', label: L('Un cimetière', 'A graveyard') }],
      reply: (v) => (v === 'plan' ? L('Ouais, ouais. Et moi, je suis Kubrick.', 'Sure. And I\'m Kubrick.') : L('T\'es une poubelle à bandes-annonces, en fait.', 'You\'re a trailer bin, basically.')) });

    // --- bloc 2 : devinettes ---
    if (F.nRated >= 10) {
      const t = F.five, opts = shuffle([...new Set([t, Math.max(0, Math.round(t * 0.4)), Math.round(t * 2.2) + 3])]);
      S.push({ kind: 'choice', id: 'g_five', guess: t, grade: (v) => Math.max(0, 1 - Math.abs(v - t) / Math.max(t, 1)), text: L('T\'as mis 5 étoiles à combien de films, à ton avis ?', 'How many films have you given 5 stars, you reckon?'),
        options: opts.map((x) => ({ v: x, label: n(x) })),
        reply: (v) => (v === t ? L(`${n(t)}, pile. Tu comptes tes reviews le soir avant de dormir ou quoi ?`, `${n(t)}, exactly. Do you count your reviews before bed or what?`)
          : t > v ? L(`${n(t)}. T'es le pote qui like toutes les stories, en fait.`, `${n(t)}. You\'re the friend who likes every story.`)
          : L(`Que ${n(t)}. T'es plus radin que tu crois.`, `Only ${n(t)}. You\'re stingier than you think.`)) });
    }
    if (F.duels[0]) S.push(duel(F.duels[0], L, V));
    if (F.decs.length >= 2) {
      const [d] = F.decs[0], opts = shuffle([d, ...shuffle(F.decs.slice(1).map((x) => x[0])).slice(0, 2)]), line = DECADE[+d];
      S.push({ kind: 'choice', id: 'g_dec', guess: d, grade: (v) => (v === d ? 1 : Math.abs(+v - +d) === 10 ? 0.5 : 0), text: L('Ta décennie préférée, d\'après tes films ?', 'Your go-to decade, judging by your films?'),
        options: opts.map((x) => ({ v: x, label: L(`Les années ${x.slice(2)}`, `The ${x}s`) })),
        reply: (v) => (v === d ? '' : L(`Raté, c'est les années ${d.slice(2)}. `, `Nope, it's the ${d}s. `)) + (line ? L(line[0], line[1]) : good()) });
    }
    if (F.heresy && F.topLoved.length >= 2) {
      const h = F.heresy, others = shuffle([...F.topLoved]).slice(0, 2), opts = shuffle([h, ...others]), k = inTop(h), line = HERESY[k];
      const say = line ? L(line[0], line[1]).replace('{r}', st(h.rating)) : L(`${st(h.rating)} à ${h.title}. Tu cherches l'attention, c'est ça ?`, `${st(h.rating)} for ${h.title}. You want attention, is that it?`);
      S.push({ kind: 'choice', id: 'g_heresy', guess: h.title, text: L('Y\'a un grand classique que t\'as massacré. Lequel ?', 'There\'s one big classic you trashed. Which one?'),
        options: opts.map((f) => ({ v: f.title, label: f.title })),
        reply: (v) => (v === h.title ? `${h.title}, ${st(h.rating)}. ` : L(`Raté, c'est ${h.title}, ${st(h.rating)}. `, `Nope, it's ${h.title}, ${st(h.rating)}. `)) + say });
    }
    S.push({ kind: 'slider', id: 'foreign', text: L('Sur 10 films, t\'en mates combien qui sont ni américains ni français ?', 'Out of 10 films, how many are neither American nor British?'),
      reply: (v) => (v <= 1 ? L('Ton passeport, c\'est Hollywood et TF1.', 'Your passport says Hollywood and prime-time TV.') : v <= 4 ? L('Un Miyazaki à Noël et un Bong Joon-ho par an, comme tout le monde.', 'A Miyazaki at Christmas and a Bong Joon-ho a year, like everyone.') : L('Tu parles le sous-titre couramment.', 'You speak fluent subtitle.')) });
    if (F.years.length >= 3) {
      const [y, c] = F.years[0], opts = shuffle([y, ...shuffle(F.years.slice(1).map((x) => x[0])).slice(0, 2)]);
      S.push({ kind: 'choice', id: 'g_year', guess: y, grade: (v) => (v === y ? 1 : Math.abs(+v - +y) === 1 ? 0.5 : 0), text: L('Ton année la plus chargée ?', 'Your busiest year?'),
        options: opts.map((x) => ({ v: x, label: x })),
        reply: (v) => (v === y ? L(`${y}, ${n(c)} films. T'as eu une rupture cette année-là ?`, `${y}, ${n(c)} films. Bad breakup that year?`)
          : L(`${y}. ${n(c)} films. Et tu t'en souviens même pas ? C'est ton chat qui a écrit tes reviews ou quoi ?`, `${y}. ${n(c)} films. And you don't even remember? Did your cat write your reviews?`)) });
    }
    if (F.dated.length >= 20) {
      const days = L(['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'], ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']);
      const lines = [L('Le dimanche soir à chialer dans ton canap\', qui pourrait te blâmer ?', 'Sunday night crying on the couch, who could blame you?'), L('Le lundi. Tu commences la semaine en fuyant la réalité, c\'est sain.', 'Monday. Starting the week by escaping reality, healthy.'),
        L('Le mardi. T\'as pas de boulot, toi ?', 'Tuesday. Don\'t you have a job?'), L('Le mercredi, jour des sorties. Tu fais la queue avec les gamins à 14 h.', 'Wednesday, release day. Queuing with the kids at 2 pm.'),
        L('Le jeudi. Le petit film en douce avant l\'afterwork.', 'Thursday. A sneaky film before after-work drinks.'), L('Le vendredi. Pizza, film, et t\'appelles ça une soirée.', 'Friday. Pizza, film, and you call that a night out.'),
        L('Le samedi. T\'as pas de vie sociale ? Tu veux en parler ?', 'Saturday. No social life? Want to talk about it?')];
      const top = F.weekdays.indexOf(Math.max(...F.weekdays)), opts = shuffle([top, ...shuffle([0, 1, 2, 3, 4, 5, 6].filter((d) => d !== top)).slice(0, 2)]);
      S.push({ kind: 'choice', id: 'g_day', guess: top, text: L('Le jour où tu mates le plus de films ?', 'The day you watch the most?'),
        options: opts.map((d) => ({ v: d, label: L(days[d][0].toUpperCase() + days[d].slice(1), days[d]) })),
        reply: (v) => (v === top ? '' : L('Raté. ', 'Nope. ')) + lines[top] });
    }
    if (F.modeR.length >= 3) {
      const [m, c] = F.modeR[0], opts = shuffle([m, ...shuffle(F.modeR.slice(1, 6).map((x) => x[0])).slice(0, 2)]);
      S.push({ kind: 'choice', id: 'g_mode', guess: m, grade: (v) => (v === m ? 1 : Math.abs(v - m) === 0.5 ? 0.5 : 0), text: L('La note que tu mets le plus ?', 'The rating you give the most?'),
        options: opts.map((r) => ({ v: r, label: st(r) })),
        reply: (v) => (v === m ? '' : L('Raté. ', 'Nope. ')) + (m >= 4 ? L(`${st(m)}, ${n(c)} fois. T'aimes tout le monde, toi. C'est fatigant.`, `${st(m)}, ${n(c)} times. You love everyone. Exhausting.`)
          : m <= 2.5 ? L(`${st(m)}, ${n(c)} fois. T'es aigri ou t'as juste très mauvais goût ?`, `${st(m)}, ${n(c)} times. Bitter, or just terrible taste?`)
          : L(`${st(m)}, ${n(c)} fois. Ni chaud ni froid, t'es l'eau du robinet du cinéma.`, `${st(m)}, ${n(c)} times. Lukewarm. You\'re the tap water of cinema.`)) });
    }
    {
      const pool = shuffle(F.shelf.filter((f) => yearOk(f.year))), trio = [];
      for (const f of pool) if (!trio.some((t) => t.year === f.year || t.title === f.title)) { trio.push(f); if (trio.length === 3) break; }
      if (trio.length === 3) { const o = [...trio].sort((a, b) => a.year - b.year)[0];
        S.push({ kind: 'choice', id: 'g_oldest', guess: o.title, text: L('Le plus vieux des trois ?', 'The oldest of the three?'),
          options: trio.map((f) => ({ v: f.title, label: f.title })),
          reply: (v) => (v === o.title ? good() : +o.year < 1995 ? L(`Raté. ${o.title}, ${o.year}. T'étais peut-être même pas né, je juge pas.`, `Nope. ${o.title}, ${o.year}. You might not even have been born, no judgement.`)
            : V(L(`Raté. ${o.title}, ${o.year}. Même pas un vieux film, et tu te plantes.`, `Nope. ${o.title}, ${o.year}. Not even an old film, and you blew it.`), L(`Raté. ${o.title}, ${o.year}. C'était hier, pourtant.`, `Nope. ${o.title}, ${o.year}. That was yesterday.`))) }); }
    }
    if (F.dated.length >= 10) {
      const d = shuffle([...F.dated]); let a = null, b = null;
      for (let i = 0; i < d.length && !a; i++) for (let j = i + 1; j < d.length; j++) if (d[i].title !== d[j].title && Math.abs(new Date(d[i].date) - new Date(d[j].date)) > 60 * 864e5) { a = d[i]; b = d[j]; break; }
      if (a) { const first = new Date(a.date) < new Date(b.date) ? a : b;
        S.push({ kind: 'choice', id: 'g_first', guess: first.title, text: L('T\'as vu lequel en premier ?', 'Which one did you see first?'),
          options: shuffle([a, b]).map((f) => ({ v: f.title, label: f.title })),
          reply: (v) => (v === first.title ? good() : L(`Raté. ${first.title} d'abord, le ${dateY(first.date)}. Tu notes tout, mais tu retiens rien.`, `Nope. ${first.title} first, on ${dateY(first.date)}. You log everything and remember nothing.`)) }); }
    }

    // --- constats (sans question) ---
    if (F.binge) S.push({ kind: 'say', text: L(`${F.binge.films.length} films le ${date(F.binge.date)}. T'avais pas d'amis ce jour-là ou c'était prévu ?`, `${F.binge.films.length} films on ${date(F.binge.date)}. No friends that day, or was it planned?`) });
    if (F.rewatch && F.rewatch.n >= 2) S.push({ kind: 'say', text: L(`${F.rewatch.f.title}, ${F.rewatch.n + 1} fois. À ce stade, c'est plus un film, c'est ta coloc.`, `${F.rewatch.f.title}, ${F.rewatch.n + 1} times. At this point it\'s not a film, it\'s your flatmate.`) });
    if (F.streak >= 5) S.push({ kind: 'say', text: L(`${F.streak} jours d'affilée avec un film. Même ta salle de sport t'a jamais vu aussi régulier.`, `${F.streak} days in a row with a film. Your gym has never seen you this consistent.`) });
    if (F.nRated >= 30 && F.q10 >= 3 && F.q90 <= 4) S.push({ kind: 'say', text: L('Toutes tes notes tiennent entre 3 et 4. Tu notes des films ou des yaourts nature ?', 'All your ratings sit between 3 and 4. Are you rating films or plain yoghurts?') });
    else if (F.nRated >= 30 && F.minR <= 0.5 && F.maxR === 5) S.push({ kind: 'say', text: L('Un jour 5 étoiles, le lendemain ½. T\'es un psychopathe, toi.', 'Five stars one day, half a star the next. You\'re a psychopath.') });
    if (F.decAvg.length >= 2) { const [bd, ba] = F.decAvg[0], [wd, wa] = F.decAvg[F.decAvg.length - 1];
      if (ba - wa >= 0.5) S.push({ kind: 'say', text: +bd < +wd ? L(`${nd(ba)} ★ pour les années ${bd.slice(2)}, ${nd(wa)} pour les années ${wd}. Ok papy.`, `${nd(ba)} ★ for the ${bd}s, ${nd(wa)} for the ${wd}s. Okay grandpa.`)
        : L(`${nd(wa)} ★ pour les années ${wd.slice(2)}. Respecte un peu tes anciens.`, `${nd(wa)} ★ for the ${wd}s. Respect your elders.`) }); }
    if (F.trend && F.trend >= 1.6) S.push({ kind: 'say', text: L(`En ${F.lastYearLabel}, t'as vu ${nd(F.trend)} fois plus de films que l'année d'avant. T'es toujours au chômage depuis ?`, `In ${F.lastYearLabel} you watched ${nd(F.trend)} times more films than the year before. Still unemployed?`) });
    else if (F.trend && F.trend <= 0.55) S.push({ kind: 'say', text: V(L(`En ${F.lastYearLabel}, deux fois moins de films. T'étais où ? On t'a pas vu.`, `In ${F.lastYearLabel}, half as many films. Where were you?`),
      L(`En ${F.lastYearLabel}, deux fois moins de films. T'as perdu le code Netflix de ton ex ?`, `In ${F.lastYearLabel}, half as many films. Lost your ex\'s Netflix password?`), L(`En ${F.lastYearLabel}, deux fois moins de films. Pause, ou t'as enfin une vie ?`, `In ${F.lastYearLabel}, half as many films. A break, or did you finally get a life?`)) });
    if (F.canon >= 0.5) S.push({ kind: 'say', text: L(`${Math.round(F.canon * 100)} % du panthéon. Ton prof de ciné serait fier. Moi, pas forcément.`, `${Math.round(F.canon * 100)}% of the canon. Your film teacher would be proud. Me, not so much.`) });
    else if (F.canon < 0.15) S.push({ kind: 'say', text: L(`${Math.round(F.canon * 100)} % des grands classiques. Y'a du boulot. Commence par ${F.unseenTop.includes('godfather') ? 'Le Parrain' : pretty(pick(F.unseenTop))}, on en reparle.`, `${Math.round(F.canon * 100)}% of the great classics. Work to do. Start with ${F.unseenTop.includes('godfather') ? 'The Godfather' : pretty(pick(F.unseenTop))}, then we'll talk.`) });
    if (F.favLow) S.push({ kind: 'say', text: L(`${F.favLow.title} est dans tes 4 favoris, et tu lui mets ${nd(F.favLow.rating)}. Je vois le style que tu veux te donner, t'inquiète.`, `${F.favLow.title} is in your top 4, and you gave it ${nd(F.favLow.rating)}. I see the image you\'re going for.`) });
    if (F.guilty) S.push({ kind: 'say', text: L(`T'as liké ${F.guilty.title} et tu lui mets ${st(F.guilty.rating)}. On va dire que c'est ironique.`, `You liked ${F.guilty.title} and gave it ${st(F.guilty.rating)}. Let\'s call it irony.`) });
    if (F.logDelay >= 14) { const w = Math.round(F.logDelay / 7); S.push({ kind: 'say', text: L(`Tu logues tes films ${w} semaine${w > 1 ? 's' : ''} après. Moi aussi, je peux inventer des reviews, hein.`, `You log your films ${w} week${w > 1 ? 's' : ''} later. I can make up reviews too, you know.`) }); }
    if (F.lists >= 5) S.push({ kind: 'say', text: L(`${n(F.lists)} listes. T'aimes bien ranger, toi. Ta chambre, elle est rangée aussi ?`, `${n(F.lists)} lists. You like tidying. Is your room tidy too?`) });
    if (F.wlOld && +F.wlOld.added.slice(0, 4) <= new Date().getFullYear() - 2) S.push({ kind: 'say', text: L(`${F.wlOld.title} dort dans ta watchlist depuis ${F.wlOld.added.slice(0, 4)}. Laisse-le reposer en paix.`, `${F.wlOld.title} has been sleeping in your watchlist since ${F.wlOld.added.slice(0, 4)}. Let it rest in peace.`) });

    // --- ordre : l'ouverture en premier, puis un tirage différent à chaque partie (une dizaine de questions, quelques constats),
    // jamais deux étapes du même genre à la suite ; la conclusion à la fin ---
    const intro = S.shift();
    const kind = (x) => (x.kind === 'say' ? 'say' : x.kind === 'duel' ? 'duel' : /^g_/.test(x.id || '') ? 'guess' : 'perso');
    const all = shuffle(S), asks = all.filter((x) => x.kind !== 'say');
    const sel = [...asks.filter((x) => kind(x) === 'duel').slice(0, 2), ...shuffle(asks.filter((x) => kind(x) === 'guess')).slice(0, 4), ...shuffle(asks.filter((x) => kind(x) === 'perso')).slice(0, 4)];
    let seq = shuffle(sel);
    for (let i = 1; i < seq.length; i++) if (kind(seq[i]) === kind(seq[i - 1])) { const j = seq.findIndex((x, k) => k > i && kind(x) !== kind(seq[i - 1])); if (j > 0) [seq[i], seq[j]] = [seq[j], seq[i]]; }
    const says = all.filter((x) => x.kind === 'say').slice(0, 4);
    says.forEach((x, k) => seq.splice(Math.min(seq.length, Math.round(((k + 1) * (seq.length + k)) / (says.length + 1))), 0, x));
    return [intro, ...seq, { kind: 'say', text: L('Ok, j\'en sais assez. Ton affiche est prête.', 'Okay, I\'ve seen enough. Your poster is ready.') }];
  }
  function duel([a, b], L, V = (...x) => x[0]) {
    return { kind: 'duel', id: `duel_${a.title}`, films: [a, b], text: V(L(`Les deux ont ${stars(a.rating)}. T'en gardes qu'un.`, `Both got ${stars(a.rating)}. You keep one.`), L(`${stars(a.rating)} chacun. Un seul repart avec toi.`, `${stars(a.rating)} each. Only one leaves with you.`)),
      reply: (v) => { const lost = v === a.title ? b : a; return V(L(`Ciao ${lost.title}, retour au bac des films à 2 €.`, `Bye ${lost.title}, back to the bargain bin.`), L(`Moi, j'aurais choisi ${lost.title}, mais bon…`, `I\'d have picked ${lost.title}, but fine…`), L(`Désolé ${lost.title}, c'est pas toi, c'est lui.`, `Sorry ${lost.title}, it\'s not you, it\'s them.`)); } };
  }

  // ---------- score : six qualités sur 100 ----------
  // Chaque qualité n'entre dans le total que si l'export contient de quoi la mesurer ; les poids restants sont renormalisés.
  // Le total brut passe par une courbe en S : les profils moyens restent au milieu, les extrêmes s'écartent vraiment (un score bas est possible).
  // Bagage : panthéon populaire + panthéon des cinéphiles (qui compte double). Passeport : variété des décennies, vieux films, déclaratif (étranger, VO).
  // Appétit : volume. Abonnement : régularité sur deux ans. Palette : toute l'échelle et les demi-étoiles. Plume : critiques écrites.
  function score(F, A, lang) {
    const L = (fr, en) => (lang === 'en' ? en : fr);
    const n = (v, d = 0) => v.toLocaleString(lang === 'en' ? 'en-GB' : 'fr-FR', { maximumFractionDigits: d, minimumFractionDigits: d });
    const pc = (v) => `${Math.round(v * 100)}${L(' %', '%')}`;
    const share = (a, b) => (b ? a / b : 0);
    const hasR = F.nRated >= 10, hasD = F.diary >= 15;
    const ax = [
      { k: 'bag', w: 0.24, on: true, name: L('Bagage', 'Baggage'), v: Math.min(1, (F.canon + (2 * F.cine) / 60) / 1.2) * 100,
        stat: L(`${pc(F.canon)} du panthéon · ${n(F.cine)} films de cinéphile`, `${pc(F.canon)} of the canon · ${n(F.cine)} cinephile films`),
        lines: [L('Les classiques, connais pas.', 'Classics? Never heard of them.'), L('Les bases sont là.', 'The basics are covered.'), L('Tu as fait tes devoirs.', 'You did your homework.')] },
      { k: 'pas', w: 0.18, on: true, name: L('Passeport', 'Passport'),
        v: F.entropy * 50 + Math.min(1, F.old * 4) * 18 + (A.foreign?.v ?? 3) / 10 * 20 + ({ vo: 12, vf: 0 }[A.vo?.v] ?? 6),
        stat: L(`${F.decs.length} décennies · ${pc(F.old)} d'avant 1970`, `${F.decs.length} decades · ${pc(F.old)} pre-1970`),
        lines: [L('Tu restes dans ta zone.', 'You stay in your lane.'), L('Tu sors un peu des clous.', 'You wander a bit.'), L('Tu fouilles partout.', 'You dig everywhere.')] },
      { k: 'app', w: 0.2, on: true, name: L('Appétit', 'Appetite'), v: 100 * (1 - Math.exp(-F.total / 700)),
        stat: L(`${n(F.total)} films vus`, `${n(F.total)} films seen`),
        lines: [L('Tu commences à peine.', 'Just getting started.'), L('Tu tiens un bon rythme.', 'Good pace.'), L('Tu vis dans le noir.', 'You live in the dark.')] },
      { k: 'abo', w: 0.14, on: hasD, name: L('Abonnement', 'Membership'), v: (F.active / 24) * 70 + Math.min(1, F.perMonth / 12) * 30,
        stat: L(`${F.active} mois actifs sur 24 · ${n(F.perMonth, 1)} films par mois`, `${F.active} active months out of 24 · ${n(F.perMonth, 1)} films a month`),
        lines: [L('Tu passes en coup de vent.', 'You drop in now and then.'), L('Un rythme de croisière.', 'Cruising speed.'), L('Pas un mois sans film.', 'Not a month without a film.')] },
      { k: 'pal', w: 0.12, on: hasR, name: L('Palette', 'Palette'), v: clamp((F.sd - 0.45) / 0.85, 0, 1) * 75 + Math.min(1, F.halves / 0.5) * 25,
        stat: L(`écart type ${n(F.sd, 2)} ★ · ${pc(F.halves)} de demi-étoiles`, `spread ${n(F.sd, 2)} ★ · ${pc(F.halves)} half stars`),
        lines: [L('Trois notes pour toute ta vie.', 'Three ratings for your whole life.'), L('Tu nuances un peu.', 'Some nuance.'), L('Tu te sers de toute l\'échelle.', 'You use the whole scale.')] },
      { k: 'plu', w: 0.12, on: true, name: L('Plume', 'Pen'), v: (100 * (1 - Math.exp(-share(F.reviews, F.total) * 8))) * (0.55 + 0.45 * Math.min(1, F.revLen / 320)),
        stat: F.reviews ? L(`${n(F.reviews)} critiques`, `${n(F.reviews)} reviews`) : L('aucune critique', 'no reviews'),
        lines: [L('Tu notes, t\'écris pas.', 'You rate, you don\'t write.'), L('Une critique de temps en temps.', 'A review now and then.'), L('Presque un critique.', 'Almost a critic.')] },
    ].map((a) => { const v = Math.round(clamp(a.v)); return { ...a, v, line: a.lines[v < 40 ? 0 : v < 70 ? 1 : 2] }; });
    const used = ax.filter((a) => a.on), W = used.reduce((s, a) => s + a.w, 0);
    const raw = used.reduce((s, a) => s + a.v * a.w, 0) / W;
    const total = Math.round(clamp(100 / (1 + Math.exp(-(raw - 52) / 11))));
    const ranks = [[95, L('Palme d\'or', 'Palme d\'Or')], [85, L('Monstre sacré', 'Screen legend')], [72, L('Réalisateur', 'Director')], [58, L('Critique', 'Critic')], [42, L('Projectionniste', 'Projectionist')], [25, L('Stagiaire', 'Intern')], [0, L('Figurant', 'Extra')]];
    const sorted = [...used].sort((a, b) => b.v - a.v);
    return { total, exact: raw, axes: used, rank: ranks.find(([m]) => total >= m)[1], best: sorted[0], worst: sorted[sorted.length - 1] };
  }

  // ---------- le personnage : deux par profil, l'un tiré au hasard ; une phrase qui fait le pont, une preuve chiffrée ----------
  function persona(F, A, lang) {
    const L = (fr, en) => (lang === 'en' ? en : fr);
    const n = (v) => v.toLocaleString(lang === 'en' ? 'en-GB' : 'fr-FR');
    const nd = (v) => v.toLocaleString(lang === 'en' ? 'en-GB' : 'fr-FR', { maximumFractionDigits: 1, minimumFractionDigits: 1 });
    const pc = (v) => `${Math.round(v * 100)}${L(' %', '%')}`;
    const rw = F.diary ? F.rewatches / F.diary : 0;
    const P = [
      { s: F.avg != null && F.avg <= 3 && F.canon >= 0.2 ? 0.6 + (3 - F.avg) + F.canon : 0, proof: L(`${nd(F.avg || 0)} ★ de moyenne, ${pc(F.canon)} du panthéon vu`, `${nd(F.avg || 0)} ★ average, ${pc(F.canon)} of the canon seen`), c: [
        ['Anton Ego', L('Le critique de Ratatouille. Il a fallu un rat pour le faire sourire. Toi, on cherche encore.', 'The critic from Ratatouille. It took a rat to make him smile. We\'re still looking for yours.')],
        ['Terence Fletcher', L('Il balance une chaise si t\'es pas au tempo. Toi, tu balances 2 étoiles.', 'He throws a chair if you\'re off tempo. You throw 2 stars.')]] },
      { s: F.avg != null && (F.avg >= 3.9 || F.high >= 0.45) ? 0.6 + (F.avg - 3.6) + F.high : 0, proof: L(`${pc(F.high)} de tes notes à 4,5 ★ ou plus`, `${pc(F.high)} of your ratings at 4.5 ★ or more`), c: [
        ['Forrest Gump', L('La vie, c\'est comme une boîte de chocolats. Pour toi, ils ont tous 4 étoiles.', 'Life is like a box of chocolates. To you, they all get 4 stars.')],
        ['Olaf', L('Il adore tout, même l\'été qui va le faire fondre. Toi, tu mets 5 étoiles à tout.', 'He loves everything, even the summer that will melt him. You give everything 5 stars.')]] },
      { s: F.total >= 1000 ? 0.5 + F.total / 3000 : 0, proof: L(`${n(F.total)} films vus`, `${n(F.total)} films seen`), c: [
        ['Augustus Gloop', L('Le gamin qui bouffe tout dans la chocolaterie. Toi, c\'est pareil avec les films.', 'The kid who eats everything in the chocolate factory. You do the same with films.')],
        ['Obélix', L('Il est tombé dans la marmite quand il était petit. Toi, dans Letterboxd.', 'He fell into the cauldron as a baby. You fell into Letterboxd.')]] },
      { s: F.avgYear && F.avgYear <= 1990 ? 0.5 + (1990 - F.avgYear) / 20 : 0, proof: L(`tes films datent de ${F.avgYear} en moyenne`, `your films date from ${F.avgYear} on average`), c: [
        ['Benjamin Button', L('Il est né vieux. Vu tes films, toi aussi.', 'He was born old. Judging by your films, so were you.')],
        ['Jacquouille', L('Il débarque du Moyen Âge et comprend rien à l\'époque. Toi, pareil passé 1990.', 'He lands from the Middle Ages and gets nothing about today. Same for you after 1990.')]] },
      { s: F.recent >= 0.4 ? 0.5 + F.recent : 0, proof: L(`${pc(F.recent)} de tes films sortis ces trois dernières années`, `${pc(F.recent)} of your films released in the last three years`), c: [
        ['Brice de Nice', L('Lui, il suit la vague. Toi, tu suis la hype : le film dont tout le monde parle, t\'y es le premier.', 'He rides the wave. You ride the hype: whatever everyone\'s talking about, you\'re first in line.')],
        ['Regina George', L('Le mercredi, on s\'habille en rose. Toi, le mercredi, tu vas voir le film dont tout le monde parle.', 'On Wednesdays we wear pink. On Wednesdays you see the film everyone\'s talking about.')]] },
      { s: rw >= 0.15 ? 0.5 + rw * 2 : 0, proof: F.rewatch ? L(`${n(F.rewatches)} revisionnages, dont ${F.rewatch.f.title} ${F.rewatch.n + 1} fois`, `${n(F.rewatches)} rewatches, including ${F.rewatch.f.title} ${F.rewatch.n + 1} times`) : L(`${n(F.rewatches)} revisionnages`, `${n(F.rewatches)} rewatches`), c: [
        ['Doctor Strange', L(`Il revit la même boucle jusqu'à ce que Dormammu craque. Toi, c'est ${F.rewatch ? F.rewatch.f.title : 'le même film'}.`, `He relives the same loop until Dormammu cracks. You do it with ${F.rewatch ? F.rewatch.f.title : 'the same film'}.`)],
        ['Dory', L('Elle oublie tout au bout de dix secondes. C\'est pour ça que tu revois les mêmes films ?', 'She forgets everything after ten seconds. Is that why you rewatch the same films?')]] },
      { s: F.wlRatio >= 1 ? 0.5 + F.wlRatio / 2 : 0, proof: L(`${n(F.watchlist)} films en watchlist, ${n(F.total)} vus`, `${n(F.watchlist)} films in your watchlist, ${n(F.total)} seen`), c: [
        ['Gollum', L('Il garde son précieux sans jamais s\'en servir. Ta watchlist, pareil.', 'He guards his precious and never uses it. Same with your watchlist.')],
        ['Scrat', L('Il court après son gland depuis cinq films sans jamais le croquer. Toi, c\'est ta watchlist.', 'He\'s chased that acorn for five films and never bitten it. That\'s your watchlist.')]] },
      { s: F.massacred.length >= 3 ? 0.5 + F.massacred.length / 6 : 0, proof: L(`${n(F.massacred.length)} classiques sous 2,5 ★${F.heresy ? `, dont ${F.heresy.title}` : ''}`, `${n(F.massacred.length)} classics under 2.5 ★${F.heresy ? `, including ${F.heresy.title}` : ''}`), c: [
        ['Le Grinch', L('Il déteste ce que tout le monde adore. Lui, c\'est Noël. Toi, c\'est les classiques.', 'He hates what everyone loves. For him it\'s Christmas. For you, the classics.')],
        ['Thanos', L('Lui, il efface la moitié de l\'univers d\'un claquement de doigts. Toi, la moitié des classiques d\'une seule note.', 'He wipes out half the universe with a snap. You wipe out half the classics with one rating.')]] },
      { s: (F.entropy >= 0.75 && F.old >= 0.12) || (A.foreign?.v ?? 0) >= 6 ? 0.5 + F.entropy * 0.5 + F.old : 0, proof: L(`${F.decs.length} décennies${F.oldest ? `, et un film de ${F.oldest.year}` : ''}`, `${F.decs.length} decades${F.oldest ? `, and a film from ${F.oldest.year}` : ''}`), c: [
        ['Indiana Jones', L('Il déterre des trucs que personne n\'a touchés depuis des siècles. Toi, des films muets.', 'He digs up things nobody has touched in centuries. You dig up silent films.')],
        ['Lara Croft', L('Elle pille des tombeaux oubliés. Toi, des filmos tchèques des années 60.', 'She raids forgotten tombs. You raid 1960s Czech filmographies.')]] },
      { s: F.cine >= 8 ? 0.5 + F.cine / 20 : 0, proof: L(`${n(F.cine)} films du panthéon des cinéphiles`, `${n(F.cine)} films from the cinephile canon`), c: [
        ['Amélie Poulain', L('Elle trouve du génie dans une crème brûlée. Toi, dans trois heures de plan fixe.', 'She finds genius in a crème brûlée. You find it in three hours of static shots.')],
        ['Patrick Bateman', L('Il te fait un exposé sur une carte de visite. Toi, sur un plan-séquence.', 'He\'ll lecture you on a business card. You\'ll lecture on a long take.')]] },
      { s: F.canon >= 0.35 && F.cine < 4 ? 0.5 + F.canon : 0, proof: L(`${pc(F.canon)} du panthéon coché`, `${pc(F.canon)} of the canon ticked off`), c: [
        ['Hermione Granger', L('Elle apprend tout par cœur pour avoir la meilleure note. Toi, tu coches le Top 250.', 'She memorises everything to get top marks. You tick off the Top 250.')],
        ['Terminator', L('Il a une liste, il la suit, rien ne l\'arrête. Toi, c\'est le Top 250.', 'He has a list, he follows it, nothing stops him. Yours is the Top 250.')]] },
      { s: F.reviews >= 30 && F.reviews >= F.total * 0.3 ? 0.5 + F.reviews / Math.max(1, F.total) + (F.low || 0) : 0, proof: L(`${n(F.reviews)} critiques écrites`, `${n(F.reviews)} reviews written`), c: [
        ['Miranda Priestly', L('Un regard, et elle a déjà jugé ta tenue. Toi, pareil avec les films, et par écrit.', 'One look and she\'s judged your outfit. You do the same with films, in writing.')],
        ['Capitaine Haddock', L('Mille millions de mille sabords. Toi, c\'est mille reviews, et pas une gentille.', 'Billions of blistering barnacles. You: a thousand reviews, not one kind.')]] },
      { s: F.total < 100 ? 2 : 0, proof: L(`${n(F.total)} films en tout`, `${n(F.total)} films in total`), c: [
        ['Ken', L('Son métier, c\'est « plage ». Le tien, c\'est pas cinéphile.', 'His job is "beach". Yours isn\'t "film buff".')],
        ['Jean-Claude Dusse', L('Il tente sa chance une fois de temps en temps, sur un malentendu. Toi, pareil avec les films.', 'He tries his luck now and then, by a fluke. Same with you and films.')]] },
      { s: 0.45, proof: L('un peu de tout, rien en trop', 'a bit of everything, nothing too much'), c: [
        ['Truman', L('Une vie réglée comme un décor de studio. Ta filmo aussi : propre, équilibrée, zéro surprise.', 'A life run like a studio set. Your films too: tidy, balanced, zero surprises.')],
        ['Bridget Jones', L('Un peu de tout, rien d\'extrême, et un journal pour tout noter. Ton Letterboxd, c\'est ton journal.', 'A bit of everything, nothing extreme, and a diary for all of it. Letterboxd is your diary.')]] },
    ];
    const best = [...P].sort((a, b) => b.s - a.s)[0], [name, line] = pick(best.c);
    return { name, line, proof: best.proof };
  }

  // ---------- verdict : phrases de complément (fiche duo et affiche) ----------
  function verdict(F, A, lang) {
    const L = (fr, en) => (lang === 'en' ? en : fr);
    const out = [];
    if (F.heresy) out.push(L(`A osé mettre ${stars(F.heresy.rating)} à ${F.heresy.title}.`, `Dared to give ${F.heresy.title} ${stars(F.heresy.rating)}.`));
    const kept = Object.values(A).filter((x) => x.kept);
    if (kept[0]) out.push(L(`A gardé ${kept[0].kept} et lâché ${kept[0].lost}.`, `Kept ${kept[0].kept}, ditched ${kept[0].lost}.`));
    if (F.rewatch) out.push(L(`A revu ${F.rewatch.f.title} ${F.rewatch.n + 1} fois.`, `Watched ${F.rewatch.f.title} ${F.rewatch.n + 1} times.`));
    if (F.five) out.push(L(`A mis 5 étoiles à ${F.five} films.`, `Gave 5 stars to ${F.five} films.`));
    return out.slice(0, 3);
  }

  // ---------- profil exemple ----------
  function demo() {
    const T = [['The Godfather', 1972], ['Pulp Fiction', 1994], ['Parasite', 2019], ['Spirited Away', 2001], ['Seven Samurai', 1954], ['In the Mood for Love', 2000], ['Interstellar', 2014], ['Fight Club', 1999], ['The Dark Knight', 2008], ['Amélie', 2001], ['La Haine', 1995], ['Portrait of a Lady on Fire', 2019], ['Barbie', 2023], ['Oppenheimer', 2023], ['Dune: Part Two', 2024], ['Everything Everywhere All at Once', 2022], ['Whiplash', 2014], ['Inception', 2010], ['The Matrix', 1999], ['Goodfellas', 1990], ['Se7en', 1995], ['Paddington 2', 2017], ['Mad Max: Fury Road', 2015], ['Le Samouraï', 1967], ['Stalker', 1979], ['Mulholland Drive', 2001], ['Aftersun', 2022], ['Past Lives', 2023], ['Fast X', 2023], ['Cats', 2019], ['Shrek 2', 2004], ['The Room', 2003], ['Titanic', 1997], ['Jaws', 1975], ['Alien', 1979], ['Metropolis', 1927], ['Breathless', 1960], ['Perfect Days', 2023], ['Anatomy of a Fall', 2023], ['Ratatouille', 2007]];
    const R = [5, 5, 4.5, 5, 4, 4.5, 4, 2.5, 4.5, 3.5, 4.5, 5, 3, 3.5, 4.5, 4, 4.5, 2, 4, 4.5, 3.5, 5, 4.5, 4, 3.5, 4, 5, 4.5, 1, 0.5, 4, 1.5, 3, 4, 4.5, 3.5, 3.5, 4.5, 4, 4.5];
    const ratings = T.map(([t, y], i) => ({ title: t, year: String(y), uri: '', rating: R[i] }));
    const diary = []; const d0 = new Date(Date.now() - 400 * 864e5);
    for (let i = 0; i < 180; i++) { const f = ratings[i % ratings.length], d = new Date(d0.getTime() + i * 2.2 * 864e5); diary.push({ ...f, rewatch: i >= ratings.length && (f.title === 'Paddington 2' || f.title === 'Shrek 2' || i % 9 === 0), date: d.toISOString().slice(0, 10) }); }
    for (let i = 0; i < 5; i++) diary.push({ ...ratings[30 + i], rewatch: false, date: diary[120].date });
    const watched = Array.from({ length: 420 }, (_, i) => ({ title: `Film ${i}`, year: String(1950 + (i % 74)), uri: `x/film-${i}/`, rating: null })).concat(ratings);
    return { username: 'exemple', diary, ratings, watched, watchlist: Array.from({ length: 187 }, (_, i) => ({ title: `W${i}` })),
      reviews: [{ title: 'Cats', year: '2019', rating: 0.5, text: 'J\'ai vu des choses que je ne peux pas oublier.' }, { title: 'Interstellar', year: '2014', rating: 4, text: 'Le temps est relatif, la durée du film aussi.' }] };
  }

  // ---------- affiches : image principale de l'article Wikipédia du film (API ouverte, sans clé) ----------
  // Seuls le titre et l'année des films en duel sont envoyés ; rien d'autre ne quitte le navigateur.
  const posters = {};
  function poster(title, year) {
    const k = `${title}|${year}`;
    if (!posters[k]) {
      // pilicense=any : les affiches sont des images non libres, écartées par défaut
      const q = (s) => `https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrlimit=3&gsrsearch=${encodeURIComponent(s)}&prop=pageimages&piprop=thumbnail&pithumbsize=500&pilicense=any`;
      const norm = (x) => slug(x).replace(/-/g, '');
      // on ne garde que l'article dont le titre est celui du film (« Paddington 2 », « Paddington 2 (film) ») : mieux vaut pas d'affiche qu'une mauvaise
      const find = (s) => fetch(q(s)).then((r) => r.json()).then((j) => {
        const pages = Object.values(j.query?.pages || {}).sort((a, b) => a.index - b.index);
        const hit = pages.find((p) => p.thumbnail && norm(p.title.replace(/\s*\(.*\)$/, '')) === norm(title));
        return hit ? hit.thumbnail.source : null;
      });
      posters[k] = find(`${title} ${year} film`).then((u) => u || find(`${title} film`)).catch(() => null);
    }
    return posters[k];
  }

  // ---------- à deux : compatibilité de deux exports ----------
  // films communs (par lien Letterboxd, sinon titre + année), accord des notes, plus grands désaccords, coups de cœur partagés,
  // recommandations croisées (adoré par l'un, jamais vu par l'autre), qui est le plus sévère, le plus curieux
  function duo(A, B, lang) {
    const L = (fr, en) => (lang === 'en' ? en : fr);
    const key = (f) => (f.uri ? uriSlug(f.uri) : `${slug(f.title)}-${f.year}`);
    const seen = (raw) => { const m = new Map(); for (const f of [...raw.watched, ...raw.ratings, ...raw.diary]) if (f.title) m.set(key(f), { ...m.get(key(f)), ...f }); return m; };
    const rated = (raw) => { const m = new Map(); for (const f of (raw.ratings.length ? raw.ratings : raw.diary)) if (f.rating != null) m.set(key(f), f); return m; };
    const sa = seen(A), sb = seen(B), ra = rated(A), rb = rated(B);
    const common = [...sa.keys()].filter((k) => sb.has(k));
    const both = [...ra.keys()].filter((k) => rb.has(k)).map((k) => ({ f: ra.get(k), a: ra.get(k).rating, b: rb.get(k).rating }));
    const agree = both.length ? both.filter((x) => Math.abs(x.a - x.b) <= 0.5).length / both.length : 0;
    // corrélation des notes communes (si assez de films), mêlée à l'accord simple et à la part de films en commun
    let corr = 0;
    if (both.length >= 5) { const ma = both.reduce((s, x) => s + x.a, 0) / both.length, mb = both.reduce((s, x) => s + x.b, 0) / both.length; let n = 0, da = 0, db = 0; for (const x of both) { n += (x.a - ma) * (x.b - mb); da += (x.a - ma) ** 2; db += (x.b - mb) ** 2; } corr = da && db ? n / Math.sqrt(da * db) : 0; }
    const overlap = common.length / Math.max(1, Math.min(sa.size, sb.size));
    const comp = Math.round(clamp(agree * 45 + Math.max(0, corr) * 35 + Math.min(1, overlap * 2) * 20));
    const fights = [...both].sort((x, y) => Math.abs(y.a - y.b) - Math.abs(x.a - x.b)).filter((x) => Math.abs(x.a - x.b) >= 1.5).slice(0, 3);
    const loved = shuffle(both.filter((x) => x.a >= 4.5 && x.b >= 4.5)).slice(0, 3);
    const recoAB = shuffle([...ra.values()].filter((f) => f.rating >= 4.5 && !sb.has(key(f)))).slice(0, 3); // à montrer à B
    const recoBA = shuffle([...rb.values()].filter((f) => f.rating >= 4.5 && !sa.has(key(f)))).slice(0, 3); // à montrer à A
    const avg = (m) => { const v = [...m.values()].map((f) => f.rating); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null; };
    const FA = facts(A), FB = facts(B);
    const na = A.username || L('toi', 'you'), nb = B.username || L('l\'autre', 'the other');
    const verdict = comp >= 75 ? L('Même canapé, même plaid.', 'Same couch, same blanket.') : comp >= 55 ? L('Compatibles, à quelques engueulades près.', 'Compatible, give or take a few arguments.') : comp >= 35 ? L('Une séance sur deux ensemble.', 'Every other screening together.') : L('Mieux vaut des séances séparées.', 'Better off watching separately.');
    return {
      na, nb, comp, verdict, common: common.length, both: both.length, agree: Math.round(agree * 100),
      harsher: avg(ra) != null && avg(rb) != null ? (avg(ra) < avg(rb) ? na : nb) : null, avgA: avg(ra), avgB: avg(rb),
      curious: FA.entropy === FB.entropy ? null : FA.entropy > FB.entropy ? na : nb,
      fights, loved, recoAB, recoBA, totalA: FA.total, totalB: FB.total,
    };
  }
  // deuxième profil exemple : mêmes goûts de base, quelques désaccords francs et d'autres films
  function demo2() {
    const d = demo(); const swap = { 'Inception': 5, 'Barbie': 4.5, 'Cats': 3, 'Parasite': 2.5, 'Interstellar': 5, 'Fast X': 4, 'Whiplash': 3, 'Stalker': 1.5 };
    const tweak = (f) => (swap[f.title] != null ? { ...f, rating: swap[f.title] } : f);
    const extra = [['Top Gun: Maverick', 2022, 5], ['The Grand Budapest Hotel', 2014, 4.5], ['Drive', 2011, 4.5], ['Arrival', 2016, 5]].map(([t, y, r]) => ({ title: t, year: String(y), uri: '', rating: r }));
    const gone = (f) => !['Metropolis', 'Le Samouraï', 'Breathless', 'Aftersun', 'Spirited Away', 'Portrait of a Lady on Fire'].includes(f.title);
    return { username: 'ami·e', diary: d.diary.filter(gone).map(tweak), ratings: [...d.ratings.filter(gone).map(tweak), ...extra], watched: d.watched.slice(80).filter(gone), watchlist: d.watchlist.slice(0, 40), reviews: [] };
  }

  window.LR = { read, demo, demo2, facts, script, score, verdict, persona, stars, poster, duo };
})();
