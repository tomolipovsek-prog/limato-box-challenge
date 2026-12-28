/* LiMATO Box Challenge • local tournament. No accounts, networking or storage. */
(() => {
  "use strict";

  const startDice = {9:2, 12:2, 15:3, 18:4};
  const penalties = [0, 2, 5, 9];
  const sum = a => a.reduce((n, v) => n + v, 0);
  const randomInt = max => Math.floor(Math.random() * max);
  const rollDie = () => 1 + randomInt(6);

  function shuffle(list) {
    for (let i = list.length - 1; i > 0; --i) {
      const j = randomInt(i + 1);
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }

  // Draw one nickname per country before reusing a country in large fields.
  const roster = [
    "SI Zala Žiga Neža Rok", "AT Fiona Lenz Anja Felix", "HR Vedran Petra Dario Ema",
    "IT Bianca Davide Chiara Flavio", "HU Bence Réka Zoltán Ildikó", "BA Lejla Adnan Ena Mirza",
    "RS Teodora Miloš Jovana Lazar", "ME Vuk Milica Danilo Anđela", "AL Drita Luan Besa Arben",
    "MK Biljana Goran Elena Dejan", "GR Nikos Eleni Yannis Sofia", "BG Iva Kaloyan Yana Boris",
    "RO Sorin Ioana Radu Alina", "CZ Šimon Klára Jakub Tereza", "SK Zuzana Matej Lenka Marek",
    "PL Piotr Alicja Oskar Zofia", "DE Lukas Greta Jan Freya", "CH Urs Lara Remo Noemi",
    "FR Lucille Maël Zoé Théo", "BE Jelle Elise Koen Amélie", "NL Bram Sanne Daan Femke",
    "GB Arthur Esme Owen Poppy", "IE Orla Cian Niamh Darragh", "ES Inés Jorge Alba Iker",
    "PT Tiago Inês Vasco Filipa", "IS Björn Ásta Einar Embla", "NO Sigrid Olav Ingrid Mikkel",
    "SE Alva Nils Ebba Gustav", "DK Mads Signe Kasper Ida", "FI Aino Eero Saara Onni",
    "EE Liis Tõnis Maarja Rasmus", "LV Māra Jānis Līga Edgars", "LT Milda Jonas Rūta Mantas",
    "UA Olena Taras Oksana Danylo", "GE Nino Levan Tamar Giorgi", "TR Elif Kerem İpek Burak",
    "MA Salma Amine Asma Rayan", "EG Tarek Farah Mostafa Hana", "TN Youssef Rim Kais Ines",
    "GH Kofi Akosua Kwame Abena", "NG Adaeze Tunde Chioma Emeka", "SN Awa Idrissa Aminata Ibra",
    "KE Zuri Otieno Wanjiku Kamau", "ZA Sipho Lerato Thabo Zola", "ET Selam Dawit Tigist Abebe",
    "JO Omar Lina Zaid Reem", "AE Mariam Hamad Dana Khalid", "IN Arjun Priya Vikram Ananya",
    "PK Ayesha Bilal Hina Saad", "BD Rafi Nusrat Tanvir Rupa", "NP Sita Nabin Asha Rajan",
    "KZ Aigerim Timur Aida Askar", "CN Mei Wei Xinyi Hao", "JP Ren Yui Haruto Aoi",
    "KR Jisoo Minho Haeun Jiho", "TH Mali Niran Pim Chai", "VN Linh Minh Thảo Huy",
    "PH Tala Paolo Ligaya Carlo", "ID Putri Adi Sari Bima", "MY Amir Aina Azlan Nur",
    "AU Ruby Lachlan Matilda Flynn", "NZ Maia Wiremu Isla Kauri", "FJ Mere Jone Litia Pita",
    "CA Noah Élodie Liam Avery", "US Hazel Mason Riley Wyatt", "MX Ximena Diego Luz Emilio",
    "CR Andrés Marisol Esteban Jimena", "JM Shanice Devon Imani Andre", "CO Camila Simón Daniela Juan",
    "PE Valeria Luis Lucía Miguel", "BR Caio Luana João Beatriz", "CL Tomás Antonia Benja Paz",
    "AR Mateo Alma Facundo Malena", "UY Agustina Bruno Martina Joaquín"
  ];

  function field(name, country, size) {
    const players = [{id:1, name, country}];
    const used = new Set([name.toLowerCase()]);
    const pools = roster.map(row => {
      const [code, ...names] = row.split(" ");
      return {code, names:shuffle(names)};
    });
    for (let pass = 0; pass < 4; ++pass) {
      for (const pool of shuffle(pools)) {
        let nick = pool.names.pop();
        while (nick && used.has(nick.toLowerCase())) nick = pool.names.pop();
        if (!nick) continue;
        players.push({id:players.length + 1, name:nick, country:pool.code, bot:true});
        used.add(nick.toLowerCase());
        if (players.length === size) return players;
      }
    }
    throw new Error("size");
  }

  // One bit per tile. Enumerate only subsets worth 24 or less, once. This
  // keeps even seven rounds for 256 entrants independent of the UI timers.
  const moves = Array.from({length:25}, () => []);
  function listMoves(next, total, mask) {
    for (let n = next; n <= 18 && total + n <= 24; ++n) {
      const selected = mask | (1 << (n - 1));
      moves[total + n].push(selected);
      listMoves(n + 1, total + n, selected);
    }
  }
  listMoves(1, 0, 0);
  const toMask = tiles => tiles.reduce((mask, n) => mask | (1 << (n - 1)), 0);

  // The bit at position t is set iff t can be made from distinct open tiles.
  function possible(mask) {
    let totals = 1;
    while (mask) {
      const tile = 32 - Math.clz32(mask & -mask);
      totals |= totals << tile;
      mask &= mask - 1;
    }
    return totals;
  }

  // Estimate how many points the next throw can clear, counting misses as 0.
  const odds = [new Float64Array(25)];
  odds[0][0] = 1;
  for (let d = 1; d <= 4; ++d) {
    const p = new Float64Array(25);
    for (let t = d; t <= d * 6; ++t) {
      for (let n = 1; n <= 6 && n <= t; ++n) p[t] += odds[d-1][t-n] / 6;
    }
    odds.push(p);
  }
  function expected(totals, dice) {
    let gain = 0;
    for (let n = dice; n <= 6 * dice; ++n) {
      if (totals & (1 << n)) gain += odds[dice][n] * n;
    }
    return gain;
  }

  // Seats differ in how readily they pay for a switch and how heavily they
  // favour high tiles. Neither choice uses the opponent's score or future dice.
  function playBot(box, seat) {
    const margin = (seat % 7) * .19;
    const weight = .06 + (seat % 5) * .04;
    const full = (1 << box) - 1;
    let open = full, score = box * (box + 1) / 2, dice = startDice[box], changes = 0;
    while (open) {
      if (open !== full && changes < 3) {
        const sums = possible(open);
        const gain = expected(sums, dice);
        if (gain < 3.5 * dice * .85) {
          let choice = dice, best = gain + penalties[changes+1] - penalties[changes] + margin;
          for (let d = 1; d <= 4; ++d) {
            const value = expected(sums, d);
            if (value > best) { best = value; choice = d; }
          }
          if (choice !== dice) { ++changes; dice = choice; }
        }
      }
      let target = 0;
      for (let i = 0; i < dice; ++i) target += rollDie();
      let move = 0, best = -1;
      for (const pick of moves[target]) {
        if ((pick & open) !== pick) continue;
        const high = 32 - Math.clz32(pick);
        const value = expected(possible(open ^ pick), dice) + high * weight;
        if (value > best || (value === best && pick > move)) { move = pick; best = value; }
      }
      if (!move) break;
      open ^= move;
      score -= target;
    }
    return [score + penalties[changes], changes];
  }

  function draw(players) {
    const n = 2 ** Math.ceil(Math.log2(players.length));
    const seeds = shuffle(players.map(p => p.id));
    const matches = [];
    // Shuffle the entrants uniformly. Space round-one byes across the tree,
    // with an independent random starting position and no empty pairings.
    const pairs = n / 2, byes = n - players.length, offset = randomInt(pairs);
    for (let r = 1, count = pairs; count; ++r, count >>= 1) {
      for (let slot = 1; slot <= count; ++slot) {
        const bye = r === 1 && (slot * byes + offset) % pairs < byes;
        const a = r === 1 ? seeds.pop() : null;
        const b = r === 1 && !bye ? seeds.pop() : null;
        matches.push({r, slot, a, b, win:bye ? a : null, bye,
          sa:[], sb:[], ca:[], cb:[], forfeit:null, tie:false});
      }
    }
    return matches;
  }

  function decide(match) {
    const diff = sum(match.sa) - sum(match.sb) || sum(match.ca) - sum(match.cb);
    match.tie = diff === 0;
    match.win = (diff || Math.random() - .5) < 0 ? match.a : match.b;
  }

  function newBoard(state, match, round, rev) {
    return {
      r:match.r, slot:match.slot, round, rev,
      open:Array.from({length:state.box}, (_, i) => i + 1),
      dice:startDice[state.box], changes:0, rolled:[], deadline:null
    };
  }

  // Resolve the current stage in parallel with the human. Later stages wait
  // until its final match is decided. After elimination, finish the bracket.
  function playStages(state, first) {
    state.board = null;
    const matches = state.matches;
    const depth = matches[matches.length - 1].r;
    for (let r = first; r <= depth; ++r) {
      const count = 2 ** (depth - r);
      const start = matches.length + 1 - 2 * count;
      for (let i = 0; i < count; ++i) {
        const m = matches[start+i];
        if (!m.win) {
          for (const side of ["a", "b"]) {
            const id = m[side];
            if (id === state.me) {
              state.board = newBoard(state, m, 1, (r - 1) * 1000 + 1);
              continue;
            }
            for (let n = 0; n < state.rounds; ++n) {
              const [score, changes] = playBot(state.box, id);
              m["s" + side].push(score);
              m["c" + side].push(changes);
            }
          }
          if (m.a !== state.me && m.b !== state.me) decide(m);
        }
        if (m.win && count > 1) {
          const parent = matches[start + count + (i >> 1)];
          parent[i % 2 ? "b" : "a"] = m.win;
        }
      }
      if (state.board) return;
    }
    state.status = "done";
  }

  function create(args) {
    const size = Number(args.size), box = Number(args.box), rounds = Number(args.rounds);
    const name = String(args.name || "").trim().replace(/\s+/g, " ");
    const country = String(args.country || "").toUpperCase();
    if (!Number.isInteger(size) || size < 4 || size > 256 || !startDice[box] ||
        ![3,5,7].includes(rounds) || [...name].length < 2 || [...name].length > 24 ||
        !/^[A-Z]{2}$/.test(country) || (window.LBCIdentity?.codes && !window.LBCIdentity.codes.includes(country))) {
      throw new Error("LBC_INVALID");
    }
    const players = field(name, country, size);
    const state = {code:"DEMO", status:"playing", size, box, rounds, me:1, host:1,
      players, matches:draw(players), board:null, lastRoll:[]};
    playStages(state, 1);
    return state;
  }

  function finish(state, leave) {
    const board = state.board;
    // Keep the caller's prior snapshot intact for UI comparisons and replay.
    state.matches = state.matches.map(m => m.r >= board.r && !m.win ?
      {...m, sa:[...m.sa], sb:[...m.sb], ca:[...m.ca], cb:[...m.cb]} : m);
    const m = state.matches.find(m => m.r === board.r && m.slot === board.slot);
    const side = m.a === state.me ? "a" : "b";
    if (leave) {
      m.forfeit = state.me;
      m.win = side === "a" ? m.b : m.a;
    } else {
      m["s" + side].push(sum(board.open) + penalties[board.changes]);
      m["c" + side].push(board.changes);
      if (board.round < state.rounds) {
        state.board = newBoard(state, m, board.round + 1, board.rev);
        return state;
      }
      decide(m);
    }
    playStages(state, board.r);
    return state;
  }

  function act(previous, action, args = {}) {
    if (action === "create") return create(args);
    if (!previous || previous.code !== "DEMO" || args.code !== previous.code) throw new Error("LBC_NOT_FOUND");
    if (previous.status !== "playing" || !previous.board) throw new Error("LBC_CLOSED");
    if (action !== "leave" && args.rev !== previous.board.rev) throw new Error("LBC_STALE");
    const board = {...previous.board, rev:previous.board.rev + 1};
    const state = {...previous, board, lastRoll:[]};
    if (action === "leave") return finish(state, true);
    if (action === "switch") {
      const d = args.dice;
      if (board.rolled.length || board.changes >= 3 || ![1,2,3,4].includes(d) || d === board.dice) {
        throw new Error("LBC_MOVE");
      }
      board.dice = d;
      ++board.changes;
    } else if (action === "roll") {
      if (board.rolled.length) throw new Error("LBC_MOVE");
      state.lastRoll = board.rolled = Array.from({length:board.dice}, rollDie);
      if (!(possible(toMask(board.open)) & (1 << sum(board.rolled)))) return finish(state, false);
    } else if (action === "close") {
      const tiles = args.tiles;
      if (!board.rolled.length || !Array.isArray(tiles) || !tiles.length ||
          new Set(tiles).size !== tiles.length || !tiles.every(n => board.open.includes(n)) ||
          sum(tiles) !== sum(board.rolled)) throw new Error("LBC_MOVE");
      board.open = board.open.filter(n => !tiles.includes(n));
      board.rolled = [];
      if (!board.open.length) return finish(state, false);
    } else {
      throw new Error("LBC_INVALID");
    }
    return state;
  }

  window.LBCTournamentDemo = Object.freeze({act});
})();

;
/* LiMATO Box Challenge · tournament spectator view.
 * This module only displays the supplied results. It never advances a player,
 * breaks a tie, or writes any scores to a tournament. */
(() => {
  "use strict";
  const instances = new WeakMap();
  const esc = value => String(value ?? "").replace(/[&<>"']/g, c =>
    ({"&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"}[c]));
  const seq = n => Array.from({length:n}, (_,i) => i);
  const known = x => x != null && x !== "" && Number.isFinite(+x);
  const total = a => a.reduce((sum,n) => sum + (known(n) ? +n : 0), 0);
  const fee = n => [0,2,5,9][+n] ?? 0;
  const key = m => m.r + "-" + m.slot;
  const has = (m,id) => id != null && (m.a === id || m.b === id);
  const finished = m => m.win != null;
  const summary = a => a.some(known) ? total(a) : "–";
  const cup = '<svg class="t36cup" viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M17 11H7c0 11 5 18 14 19m26-19h10c0 11-5 18-14 19M30 41v6l-7 6h18l-7-6v-6M19 58h26"/><path d="M16 6h32c0 21-4 35-16 35S16 27 16 6Z" fill="currentColor" fill-opacity=".12"/><path d="m32 13 2.4 6 6.4.4-5 4 1.6 6.3-5.4-3.5-5.4 3.5 1.6-6.3-5-4 6.4-.4Z" fill="currentColor" stroke="none"/></svg>';
  const svg = path => '<svg class="t36icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + path + '"/></svg>';
  const icons = {
    tree:svg("M3 3h6v6H3m0 6h6v6H3M9 6h7v12H9m7-6h5"),
    ranks:svg("M3 20v-9h6V4h6v10h6v6zM9 11v9m6-6v6"),
    games:svg("M4 3h16v18H4zM8 8h8m-8 4h8m-8 4h4"),
    target:svg("M12 2v5m0 10v5M2 12h5m10 0h5M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0Z"),
    next:svg("m8 5 7 7-7 7"),
    back:svg("m16 5-7 7 7 7")
  };

  function player(p, fallback = "–") {
    if (!p) return '<span class="t36wait">' + esc(fallback) + '</span>';
    const c = String(p.country || "").toUpperCase();
    const flags = window.LBCIdentity;
    const i = flags?.codes?.indexOf(c) ?? -1;
    const country = esc(flags?.displayName?.(c) || c);
    const flag = i < 0 ? '<span class="t36unknown">◎</span>' :
      '<span class="v0622-flag" role="img" aria-label="'+country+'" title="'+country+
      '" style="background-position:-'+i%16*32+'px -'+Math.floor(i/16)*24+'px"></span>';
    return '<span class="t36user">' + flag + '<bdi title="'+esc(p.name)+'">'+esc(p.name)+'</bdi></span>';
  }

  // A branch is always a complete subtree, up to 8 entrants and 3 stages.
  // The maximum draw (256 players) still only needs 7 match cards on screen.
  function model(state, lang) {
    const t = (sl,en) => lang === "sl" ? sl : en;
    const people = new Map((state.players || []).map(p => [p.id,p]));
    // The room limit can exceed the number of entrants actually seeded.
    const seeded = state.status === "playing" || state.status === "done";
    const entrants = (seeded && people.size) || +state.size || people.size;
    const depth = Math.ceil(Math.log2(Math.max(2,Math.min(256,entrants))));
    const size = 2 ** depth;
    const supplied = new Map((state.matches || []).map(m => [key(m),m]));
    const matches = new Map();
    const number = m => size - (size >> (m.r - 1)) + m.slot;
    const stage = r => [
      t("Finale","Final"), t("Polfinale","Semifinals"), t("Četrtfinale","Quarterfinals"),
      t("Osmina finala","Round of 16")
    ][depth-r] || t(r+". krog","Round of "+(size >> (r-1)));
    const get = (r,s) => matches.get(r+"-"+s);
    for (let r=1; r<=depth; r++) {
      for (let slot=1; slot<=(size >> r); slot++) {
        const data = supplied.get(r+"-"+slot);
        const m = {...data,r,slot};
        m.a = m.a ?? get(r-1,2*slot-1)?.win ?? null;
        m.b = m.b ?? get(r-1,2*slot)?.win ?? null;
        for (const field of ["sa","sb","ca","cb"]) if (!Array.isArray(m[field])) m[field] = [];
        m.ready = Boolean(data && m.a != null && m.b != null && !m.bye);
        m.playing = state.status === "playing" && m.ready && !finished(m) &&
          (state.code !== "DEMO" || state.board?.r === r);
        matches.set(key(m),m);
      }
    }
    const all = Array.from(matches.values());
    const mine = all.filter(m => has(m,state.me));
    const own = mine.filter(m => m.ready || finished(m)).pop() || mine.at(-1);
    const latest = all.filter(m => m.playing).pop() || all.filter(finished).pop() || all[0];
    const champ = state.status === "done" ? people.get(get(depth,1).win) : null;
    const rounds = Math.min(20,Math.max(1,+state.rounds || 3));
    const rows = new Map(Array.from(people,([id,p]) => [id, {
      p, wins:0, played:0, count:0, score:0, switches:0, fees:0, zeros:0,
      rank:champ && id === champ.id ? 1 : null, stars:champ && id === champ.id ? 30 : 0
    }]));
    for (const m of all) for (const side of ["a","b"]) {
      const row = rows.get(m[side]);
      if (!row) continue;
      row.last = m;
      if (m.bye) continue;
      if (finished(m)) {
        row.played++;
        if (m.win === row.p.id) { row.wins++; row.stars += 10; }
        else row.rank = 1 + (size >> m.r);
      }
      const scores = m["s"+side], changes = m["c"+side];
      row.score += total(scores);
      row.count += scores.filter(known).length;
      row.zeros += scores.filter(n => known(n) && +n === 0).length;
      row.switches += total(changes);
      row.fees += total(changes.map(fee));
    }
    return {t,people,depth,size,matches,all,number,stage,get,own,latest,champ,rounds,rows,me:state.me,
      done:state.status === "done",cancelled:state.status === "cancelled"};
  }

  function result(v,m) {
    const t = v.t;
    if (m.bye) return t("Prost prehod","Bye");
    if (m.forfeit != null && m.tie) return t("Iztek časa · žreb","Timeout · draw");
    if (m.forfeit != null) return t("Predaja","Forfeit");
    if (finished(m)) return m.tie ? t("Žreb","Draw") : t("Končano","Complete");
    if (v.cancelled) return t("Prekinjeno","Cancelled");
    if (m.playing) return t("V živo","Live");
    return t("Čakanje","Pending");
  }

  function competitor(v,m,side) {
    const p = v.people.get(m[side]);
    const feeder = v.get(m.r-1,m.slot*2-(side === "a" ? 1 : 0));
    const label = m.bye ? v.t("Prosto","Bye") :
      feeder ? v.t("Zmagovalec","Winner")+" #"+v.number(feeder) : v.t("Čakanje","Pending");
    return player(p,label);
  }

  function card(v,m) {
    const row = side => {
      const won = finished(m) && m[side] === m.win;
      const score = m.forfeit != null && m.forfeit === m[side] ? v.t("P","F") : summary(m["s"+side]);
      return '<span class="t36line'+(won ? " t36won" : "")+'">'+competitor(v,m,side)+
        '<span class="t36score">'+(won ? "✓ " : "")+score+'</span></span>';
    };
    return '<button type="button" class="t36card'+(has(m,v.me) ? " t36own" : "")+
      '" data-game="'+key(m)+'"><span class="t36meta"><span>#'+v.number(m)+'</span>'+
      '<span'+(m.playing ? ' class="t36live"' : '')+'>'+result(v,m)+'</span></span>'+
      row("a")+row("b")+'</button>';
  }

  function locate(ui,v,m) {
    ui.start = Math.max(1,Math.min(m.r,v.depth-2));
    ui.branch = Math.floor((m.slot-1) / 2**(ui.start+2-m.r));
    ui.x = 0;
  }

  function tree(v,ui) {
    const {t,depth,size,get,stage,own,latest} = v;
    const start = ui.start, end = Math.min(depth,start+2);
    const count = size >> end;
    const branch = Math.max(0,Math.min(count-1,ui.branch));
    const full = end === depth;
    const top = get(end,branch+1);
    const advanced = v.people.get(top.win);
    const ending = full ? t("Prvak","Champion") : t("Napredovanje","Advances");
    const keys = seq(end-start+1).map(i => start+i);
    const picker = depth > 3 ? '<div class="t36tools"><select data-pick="start" aria-label="'+t("Krogi","Stages")+'">'+
      seq(depth-2).map(i => '<option value="'+(i+1)+'"'+(start===i+1 ? " selected" : "")+'>'+
        stage(i+1)+' → '+stage(i+3)+'</option>').join("")+'</select>'+
      (count>1 ? '<select data-pick="branch" aria-label="'+t("Veja žreba","Branch")+'">'+
        seq(count).map(b => '<option value="'+b+'"'+(branch === b ? " selected" : "")+'>'+
          t("Veja","Branch")+' '+(b+1)+' / '+count+' · #'+v.number(get(start,4*b+1))+'–'+
          v.number(get(start,4*b+4))+'</option>').join("")+'</select>' : "")+'</div>' : "";
    const jump = '<div class="t36tools">'+
      (own ? '<button type="button" data-jump="own">'+icons.target+t("Moja tekma","My match")+'</button>' : "")+
      (depth>3 || !own || key(own)!==key(latest) ? '<button type="button" data-jump="latest">'+
        (v.done ? t("Finale","Final") : t("Zadnja tekma","Latest match"))+icons.next+'</button>' : "")+'</div>';
    const columns = keys.map(r => {
      const n = 2 ** (end-r);
      return '<div class="t36col"><div class="t36heading">'+stage(r)+'</div><div class="t36track">'+
        seq(n).map(i => '<div class="t36node'+(n>1 ? (i%2 ? ' t36lower' : ' t36upper') : ' t36last')+'">'+
          card(v,get(r,branch*n+i+1))+'</div>').join("")+'</div></div>';
    });
    const advance = '<div class="t36award">'+(full ? cup : icons.next)+
      (advanced ? player(advanced) : '<span class="t36wait">'+t("Zmagovalec","Winner")+' #'+v.number(top)+'</span>')+
      (!full ? '<button type="button" data-jump="next">'+stage(end+1)+icons.next+'</button>' : '')+'</div>';
    columns.push('<div class="t36col"><div class="t36heading">'+ending+
      '</div><div class="t36track"><div class="t36node">'+advance+'</div></div></div>');
    const short = keys.map(r => ({0:t("Finale","Final"),1:"½",2:"¼",3:"⅛"})[depth-r] || r+".");
    short.push(full ? cup : icons.next);
    return '<div class="t36bar">'+picker+jump+'</div>'+
      '<div class="t36scrollnav">'+short.map((k,i) => '<button type="button" data-col="'+i+
        '" aria-label="'+(keys[i] ? stage(keys[i]) : ending)+'">'+k+'</button>').join("")+'</div>'+
      '<div class="t36scroll" tabindex="0" role="region" aria-label="'+t("Turnirska shema","Tournament bracket")+
      '"><div class="t36tree" style="--columns:'+columns.length+'">'+columns.join("")+'</div></div>'+
      '<p class="t36hint">'+t("Izberi tekmo za rezultate posameznih rund. Nižji rezultat je boljši.",
        "Select a match for round scores. Lower scores are better.")+'</p>';
  }

  function standings(v) {
    const {t} = v;
    const metrics = [
      ["played",t("Tekme","Played")],["wins",t("Zmage","Wins")],["score",t("Točke","Score")],
      ["zeros",t("Ničle","Zeros")],["switches",t("Menjave","Switches")],
      ["fees",t("Pribitki","Fees")],["stars",t("Zvezdice","Stars")]
    ];
    const order = Array.from(v.rows.values()).sort((a,b) =>
      (a.rank || 0)-(b.rank || 0) || b.wins-a.wins || a.score-b.score);
    const long = order.length > 8;
    const jump = long ? '<div class="t36bar"><div class="t36tools">'+
      (v.people.has(v.me) ? '<button type="button" data-place="me">'+icons.target+t("Moje mesto","My place")+'</button>' : '')+
      '<button type="button" data-place="first">↑ '+t("Na vrh","Top")+'</button></div></div>' : '';
    return jump+'<div class="t36table'+(long ? " t36long" : "")+'" role="table" aria-label="'+t("Lestvica","Standings")+'">'+
      '<div class="t36tr t36labels" role="row"><span role="columnheader">#</span><span role="columnheader">'+
      t("Igralec","Player")+'</span>'+metrics.map(([,label]) => '<span role="columnheader">'+label+'</span>').join("")+
      '</div>'+order.map(row => {
        const own = row.p.id === v.me;
        const link = '<button type="button" data-history="'+Number(row.p.id)+'">'+player(row.p)+icons.next+'</button>';
        return '<div class="t36tr'+(own ? " t36mine" : "")+(row.rank === 1 ? ' t36first' : '')+'" role="row">'+
          '<span role="cell">'+(row.rank ?? "–")+'</span><span role="cell">'+link+'</span>'+
          metrics.map(([k,label]) => '<span role="cell"><span class="t36metric">'+label+'</span>'+
            (k==="score" && !row.count ? "–" : row[k])+(k==="stars" ? " ★" : "")+'</span>').join("")+'</div>';
      }).join("")+'</div><p class="t36hint">'+t(
        "Igralci, ki izpadejo v istem krogu, si delijo mesto. Točke že vključujejo pribitke. Izberi igralca za pregled tekem.",
        "Players eliminated in the same stage share a place. Scores include fees. Select a player to see their matches.")+
      '</p><p class="t36hint">'+t(
        "10 zvezdic LiMATO za vsako zmago brez prostih prehodov, dodatnih 30 za naslov. Zvezdice nimajo denarne vrednosti.",
        "10 LiMATO stars per win, excluding byes, plus 30 for the title. Stars have no cash value.")+'</p>';
  }

  function scorecard(v,m,side) {
    const {t,rounds} = v;
    const scores=m["s"+side], changes=m["c"+side];
    const won = finished(m) && m[side] === m.win;
    const modifier = won ? " t36winner" : "";
    const state = won ? t("Zmaga","Won") :
      m.forfeit != null && m.forfeit === m[side] ? t("Predaja","Forfeit") : "";
    const lines = seq(Math.max(rounds,scores.length,changes.length)).map(i =>
      '<tr><th scope="row">'+(i+1)+'</th><td>'+(known(scores[i]) ? +scores[i] : "–")+
      '</td><td>'+(known(changes[i]) ? +changes[i] : "–")+'</td><td>'+
      (known(changes[i]) ? "+"+fee(changes[i]) : "–")+'</td></tr>');
    return '<div class="t36sheet'+modifier+'"><div class="t36sheetname">'+competitor(v,m,side)+
      '<span>'+state+'</span></div><table><thead><tr><th>'+t("Runda","Round")+'</th><th>'+t("Točke","Score")+
      '</th><th>'+t("Menjave","Switches")+'</th><th>'+t("Pribitek","Fee")+'</th></tr></thead><tbody>'+
      lines.join("")+'</tbody><tfoot><tr><th>'+t("Skupaj","Total")+'</th><td>'+summary(scores)+'</td><td>'+
      summary(changes)+'</td><td>'+(changes.some(known) ? "+"+total(changes.map(fee)) : "–")+
      '</td></tr></tfoot></table></div>';
  }

  function detail(v,ui) {
    const {t,people,all} = v;
    const games = ui.filter == null ? all : all.filter(m => has(m,ui.filter));
    const m = games.find(g => key(g) === ui.game) || games.at(-1) || v.own || v.latest;
    const index = games.indexOf(m);
    const line = g => '#'+v.number(g)+' · '+v.stage(g.r)+' · '+
      esc(people.get(g.a)?.name || "–")+' / '+esc(people.get(g.b)?.name || "–");
    const reason = m.bye ? t("Prost prehod brez igre.","Bye. No match played.") :
      m.forfeit != null && m.tie ? t("Obema je hkrati potekel čas. Odločil je žreb.","Both players timed out together. A draw decided the winner.") :
      m.forfeit != null ? t("Tekma se je končala s predajo ali iztekom časa.","The match ended by forfeit or timeout.") :
      finished(m) && m.tie ? t("Ob enakih točkah in številu menjav je odločil žreb.","Scores and switch counts were tied. The draw decided the winner.") :
      finished(m) && total(m.sa)===total(m.sb) ? t("Odločilo je manjše število menjav.","Fewer switches broke the tie.") : "";
    return '<div class="t36filters"><select data-pick="person" aria-label="'+t("Igralec","Player")+'">'+
      '<option value="">'+t("Vsi igralci","All players")+'</option>'+
      Array.from(people.values()).map(p => '<option value="'+Number(p.id)+'"'+(ui.filter === p.id ? ' selected' : '')+'>'+
        esc(p.name)+' · '+esc(p.country)+'</option>').join("")+'</select>'+
      '<div class="t36steps"><button type="button" data-step="-1" aria-label="'+t("Prejšnja tekma","Previous match")+
      '"'+(index<=0 ? ' disabled' : '')+'>'+icons.back+'</button>'+
      '<select data-pick="game" aria-label="'+t("Tekma","Match")+'">'+games.map(g =>
        '<option value="'+key(g)+'"'+(g===m ? ' selected' : '')+'>'+line(g)+'</option>').join("")+'</select>'+
      '<button type="button" data-step="1" aria-label="'+t("Naslednja tekma","Next match")+
      '"'+(index<0 || index>=games.length-1 ? ' disabled' : '')+'>'+icons.next+'</button></div></div>'+
      '<div class="t36bar"><strong class="t36title">'+v.stage(m.r)+' · #'+v.number(m)+' · '+result(v,m)+'</strong>'+
      '<button type="button" data-jump="game">'+icons.tree+t("Pokaži v žrebu","Show in bracket")+'</button></div>'+
      '<div class="t36sheets">'+scorecard(v,m,"a")+scorecard(v,m,"b")+'</div>'+
      '<p class="t36hint">'+(reason ? '<b>'+reason+'</b> ' : '')+
      t("Točke vključujejo pribitke za menjavo kock. Prva menjava doda 2, druga 3 in tretja 4 točke.",
        "Scores include dice switch fees. The first switch adds 2 points, the second 3 and the third 4.")+'</p>';
  }

  function crown(v) {
    if (!v.champ) return "";
    const row = v.rows.get(v.champ.id);
    return '<div class="t36crown" role="status">'+cup+'<div class="t36honor"><span>'+
      v.t("Zmagovalec turnirja","Tournament champion")+'</span>'+player(v.champ)+'</div>'+
      '<b>'+row.stars+' ★ LiMATO</b></div>';
  }

  function create(el,code) {
    const root = document.createElement("div");
    root.className = "t36view";
    root.dir = "ltr";
    root.innerHTML = '<div class="t36hero"></div><div class="t36tabs" role="group"></div><div class="t36body"></div>';
    el.replaceChildren(root);
    const defaults = {tab:"tree",start:1,branch:0,x:0,y:0,game:null,filter:null};
    const ui = {...defaults};
    const hero = root.querySelector(".t36hero"), tabs = root.querySelector(".t36tabs"), body = root.querySelector(".t36body");
    const contents = {tree,ranks:standings,games:detail};
    let v, previous, priorCrown, priorTabs, priorBody;
    const scroll = () => body.querySelector(".t36scroll");
    const focusMatch = m => {
      const match = body.querySelector('[data-game="'+key(m)+'"]');
      const pane = scroll();
      if (!match || !pane) return;
      const b = match.getBoundingClientRect(), a = pane.getBoundingClientRect();
      if (b.left<a.left || b.right>a.right) pane.scrollLeft += b.left-a.left-12;
      if (b.top<0 || b.bottom>window.innerHeight) match.scrollIntoView({block:"nearest",inline:"nearest"});
      match.focus({preventScroll:true});
      match.classList.add("t36marked");
    };

    function draw() {
      const t = v.t;
      const top = crown(v);
      if (top !== priorCrown) { hero.innerHTML=top; priorCrown=top; }
      const navigation = [["tree",t("Žreb","Bracket")],["ranks",t("Lestvica","Standings")],["games",t("Tekme","Matches")]]
        .map(([id,label]) => '<button type="button" data-tab="'+id+'" aria-pressed="'+(ui.tab===id)+'">'+
          icons[id]+label+'</button>').join("");
      const active = root.contains(document.activeElement) ? document.activeElement : null;
      const selector = active?.getAttributeNames().find(k => k.startsWith("data-"));
      const value = selector && active.getAttribute(selector);
      if (navigation !== priorTabs) { tabs.innerHTML=navigation; priorTabs=navigation; }
      const next = contents[ui.tab](v,ui);
      if (next !== priorBody) {
        body.innerHTML=next;
        priorBody=next;
        const pane = scroll();
        if (pane) {
          pane.scrollLeft=ui.x;
          pane.addEventListener("scroll",() => { if (pane.isConnected) ui.x=pane.scrollLeft; },{passive:true});
        }
        const list=body.querySelector(".t36long");
        if (list) {
          list.scrollTop=ui.y;
          list.addEventListener("scroll",() => { if (list.isConnected) ui.y=list.scrollTop; },{passive:true});
        }
      }
      if (selector && !active.isConnected)
        root.querySelector('['+selector+'="'+value+'"]')?.focus({preventScroll:true});
    }

    root.addEventListener("click", event => {
      const btn = event.target.closest("button");
      if (!btn || !root.contains(btn) || btn.disabled) return;
      const {tab,game,history,jump,step,col,place} = btn.dataset;
      if (place) {
        const list=body.querySelector(".t36long");
        if (place === "first") list.scrollTop=0;
        else list.querySelector(".t36mine")?.scrollIntoView({block:"center"});
        return;
      }
      const before = ui.tab;
      if (tab) ui.tab = tab;
      if (game) { ui.tab="games"; ui.game=game; ui.filter=null; }
      if (history) {
        ui.filter=+history;
        const last = v.rows.get(ui.filter)?.last;
        if (!last) return;
        ui.tab="games"; ui.game=key(last);
      }
      if (step) {
        const select = body.querySelector('[data-pick="game"]');
        ui.game = select.options[select.selectedIndex + +step].value;
      }
      if (col) {
        const pane=scroll(), target=pane.querySelectorAll(".t36col")[+col];
        pane.scrollLeft += target.getBoundingClientRect().left-pane.getBoundingClientRect().left-8;
        return;
      }
      let target;
      if (jump) {
        if (jump==="next") target=v.get(ui.start+3,Math.floor(ui.branch/2)+1);
        else if (jump==="game") target=v.matches.get(ui.game);
        else target=v[jump];
        target = target || v.own || v.latest;
        ui.tab="tree";
        locate(ui,v,target);
      }
      draw();
      if (target) focusMatch(target);
      if (before !== ui.tab && tabs.getBoundingClientRect().top < 0) tabs.scrollIntoView({block:"start"});
      if (game || history) body.querySelector('[data-pick="game"]')?.focus({preventScroll:true});
    });

    root.addEventListener("change", event => {
      const {value,dataset:{pick}} = event.target;
      if (pick === "start") { ui.start=+value; ui.branch=0; ui.x=0; }
      if (pick === "branch") { ui.branch=+value; ui.x=0; }
      if (pick === "person") {
        ui.filter=value === "" ? null : +value;
        const m = v.rows.get(ui.filter)?.last;
        if (m) ui.game=key(m);
      }
      if (pick === "game") ui.game=value;
      draw();
    });

    return {root,code,update(state,lang) {
      // Dice animation and clock updates have no impact on the bracket.
      const hash=JSON.stringify([lang,state.status,state.size,state.rounds,state.me,state.players,state.matches]);
      if (hash === previous) return;
      const next = model(state,lang);
      const fresh = !v || v.size!==next.size ||
        (v.done && state.status==="playing");
      const wasDone = v?.done;
      v=next;
      root.lang=lang;
      if (fresh) Object.assign(ui,defaults);
      if (fresh || (v.done && !wasDone && ui.tab==="tree")) locate(ui,v,v.done ? v.latest : v.own || v.latest);
      if (!ui.game || !v.matches.has(ui.game)) ui.game=key(v.own || v.latest);
      if (ui.filter != null && !v.people.has(ui.filter)) ui.filter=null;
      draw();
      previous=hash;
    }};
  }

  function render(el,state,lang="sl") {
    if (!el || !state) return;
    let instance=instances.get(el);
    if (!instance || instance.code !== state.code || instance.root.parentNode !== el) {
      instance=create(el,state.code);
      instances.set(el,instance);
    }
    instance.update(state,lang === "sl" ? "sl" : "en");
  }
  window.LBCTournamentView=Object.freeze({render});
})();

;
/* LiMATO Box Challenge 0.6.37 • Turnir. Only a practice score is available. */
(()=>{
"use strict";
const q=id=>document.getElementById(id), isPreview=!!window.LBCT36Preview;
const lang=()=>q("lang").value==="sl"?"sl":"en", t=(sl,en)=>lang()==="sl"?sl:en;
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const sumOf=a=>(a||[]).reduce((a,b)=>a+b,0), fees=[0,2,5,9];
const key="lbc-t36-"+(isPreview?"preview":"play");
const moneyModes=Object.freeze([{unit:"EUR",enabled:false},{unit:"Pi",enabled:false}]);
const read=()=>{try{return JSON.parse(localStorage.getItem(key))}catch{return null}};
const store=o=>{try{if(o)localStorage.setItem(key,JSON.stringify(o));else localStorage.removeItem(key)}catch{}};
const codeRx=/^[0-9A-F]{8}$/;
let room=null, offline=false, picked=[], pending=false, net=0, seq=0, nextPoll=0, offset=0, lastPoint="", err="", runId="", preset=8, panel, openRules=false, lastCard="";
let invite=(location.hash.match(/^#turnir=([a-f0-9]{8})$/i)||[])[1]?.toUpperCase()||"";
const previous=read();
const cup=`<svg aria-hidden="true" class="tcup" width="72" height="72" viewBox="0 0 96 96" fill="none">
<defs><linearGradient id="t36gold" x2="95%" y2="84%"><stop stop-color="#ffe692"/><stop offset=".24" stop-color="#fff5c3"/><stop offset=".56" stop-color="#eab053"/><stop offset=".74" stop-color="#fff1a4"/><stop offset="1" stop-color="#c88130"/></linearGradient></defs>
<circle cx="48" cy="48" r="44" stroke="#f8d69c" opacity=".38"/><path d="M25 25H13Q12 51 35 50M71 25H83Q84 51 61 50" stroke="url(#t36gold)" stroke-width="5" stroke-linecap="round"/>
<path d="M25 18H71Q71 52 52 57V64L56 70H40L44 64V57Q25 52 25 18ZM31 73H65L68 79H28Z" fill="url(#t36gold)"/>
<path d="M48 23L51 31L60 32L53 38L55 47L48 42L41 47L43 38L36 32L45 31Z" fill="#613056"/>
<path d="M31 22Q32 47 45 52" stroke="white" opacity=".54" stroke-width="2.5"/><path d="M19 54L21 59L26 61L21 63L19 68L17 63L12 61L17 59ZM77 54L79 59L84 61L79 63L77 68L75 63L70 61L75 59Z" fill="#ffe1a3"/></svg>`;
const tag=(id,txt,cls="",disabled=false)=>`<button type="button" class="${cls}" id="t36-${id}" ${disabled?"disabled":""}>${txt}</button>`;
function flag(c){
  const i=window.LBCIdentity.codes.indexOf(c), title=esc(window.LBCIdentity.displayName(c));
  return i<0?"":`<span class="v0622-flag" role="img" aria-label="${title}" title="${title}" style="background-position:-${i%16*32}px -${Math.floor(i/16)*24}px"></span>`;
}
const player=p=>p?`<span class="tplayer">${flag(p.country)}<bdi>${esc(p.name)}</bdi></span>`:"—";
const getPlayer=id=>room.players.find(p=>p.id===id);
const mine=m=>m.a===room.me||m.b===room.me;
const lost=()=>room.matches.some(m=>mine(m)&&m.win&&m.win!==room.me);
const isActive=()=>q("playMode")?.value==="tournament";
const stage=(r,n)=>({1:t("Finale","Final"),2:t("Polfinale","Semifinals"),3:t("Četrtfinale","Quarterfinals")}[Math.ceil(Math.log2(n))-r+1]||t(r+". krog","Stage "+r));
const current=()=>room.board&&room.matches.find(m=>m.slot===room.board.slot&&m.r===room.board.r);
function message(text="",recover=false){
  err=text;const el=q("t36-msg");if(el){
    el.hidden=!text;el.textContent=text;
    if(text&&recover){
      const b=document.createElement("button");b.type="button";b.id="t36-local";
      b.textContent=t("Zapri na tej napravi","Close on this device");
      el.append(" ",b);
    }
  }
}
function terms(){
  const future=t("V pripravi","In development");
  return `<div class="tprizes">
    <div><b>★ ${t("LiMATO zvezdice","LiMATO stars")}</b>
    <span>${t("10 za zmago v dvoboju in še 30 za naslov. Brez denarne vrednosti.","10 per match win and 30 extra for the title. No cash value.")}</span></div>
    <div class="tsoon">${moneyModes.map(m=>`<button type="button" disabled>${m.unit} · ${future}</button>`).join("")}</div></div>`;
}
function rules(){
  return `<details id="t36-rules" ${openRules?"open":""}><summary>${t("Kako poteka turnir?","How do tournaments work?")}</summary><ol>
    ${[
    t("Za preizkus izberi število igralcev in zaigraj proti računalniku. Za spletni turnir pošlji povabilo prijateljem. Vsak se pridruži s svojo napravo.","Practise against computer players or invite friends to a private online tournament. Each player joins on a separate device."),
    t("Gostitelj lahko začne s 4 do 256 prijavljenimi ali pred žrebom dopolni prosta mesta z računalniškimi igralci. Žreb določi pare in morebitne proste prehode. Zmagovalci napredujejo do finala. En poraz pomeni izpad.","The host can start with 4 to 256 entrants or fill vacancies with computer players before the draw. A random draw assigns pairs and any byes. Winners advance. One loss eliminates you."),
    t("V dvoboju z računalnikom se njegov rezultat prikaže po vsaki tvoji rundi. Dvoboje med računalniki igra samodejno zaključi.","In a match against the computer, its score appears after each of your rounds. Matches between computer players finish automatically."),
    t("Človeška tekmeca igrata hkrati. Vrzi kocke in zapri številke, ki skupaj dajo vsoto meta. Če kombinacije ni ali zapreš vse številke, se runda konča.","Two human opponents play at the same time. Roll and close tiles that add up to your roll. A round ends when no move is possible or you close every tile."),
    t("V posamezni rundi lahko pred metom trikrat spremeniš število kock. Pribitki +2, +3 in +4 se prištejejo preostalim številkam. Nižji seštevek zmaga. Ob izenačenju odloči manj menjav, nato žreb.","Change the dice count up to three times per round before rolling. Costs of +2, +3 and +4 add to your open tiles. Lowest total wins. Ties go to fewer changes, then a draw."),
    t("Na spletu imaš za vsak met, menjavo ali potrditev izbire 120 sekund. Ob izteku izgubiš dvoboj. Če oba zamudita isti rok, odloči žreb. Med čakanjem na tekmeca čas miruje. Preizkus nima ure.","Online, each roll, change or confirmed selection has a 120-second limit. A missed deadline forfeits the match. A simultaneous timeout is decided by draw. Your timer pauses while you wait for an opponent. Practice is untimed."),
    t("Zvezdice veljajo samo za ta turnir. Ni vplačil, nakupov, prenosov ali izplačil. Prosti prehod ne prinese zvezdic.","Stars count only for this tournament. No deposits, purchases, transfers or withdrawals. Byes earn no stars.")
    ].map(x=>"<li>"+x+"</li>").join("")}
  </ol></details>`;
}
function head(sub,title,desc,right=""){
  return `<div class="thead36">${cup}<div><small>${sub}</small><h2>${title}</h2><p>${desc}</p></div>${right}</div>`;
}
function home(){
  const demoText=t("Preizkus proti računalniku","Practise against the computer");
  const saved=read()?.code,cont=!isPreview&&codeRx.test(saved)?saved:"";
  return `${head(t("LiMATO • Izločanje","LiMATO • Knockout"),t("Turnir","Tournament"),
      t("Od prvega dvoboja do finala. Zmaga nižji seštevek.","From the first match to the final. Lowest total wins."))}
    <div class="thome ${isPreview?"tprev":""}">
      <div class="tsetup">
        <div class="tsize"><label for="t36-size">${t("Število igralcev","Players")} <small>4–256</small></label>
        <input id="t36-size" type="number" inputmode="numeric" min="4" max="256" step="1" value="${esc(preset)}" required></div>
        <div class="tsteps">${[4,8,16,32,64,128,256].map(n=>`<button type="button" data-size="${n}" aria-pressed="${+preset===n}">${n}</button>`).join("")}</div>
        <div id="t36-preview" aria-live="polite"></div>
        <div class="tstart">${isPreview?"":tag("host",t("Ustvari spletni turnir","Host online"),"primary")}
        ${tag("demo",demoText,isPreview?"primary":"")}</div>
      </div>
      ${isPreview?`<div class="tjoin"><h3>${t("Predogled","Preview")}</h3><p>${t("Začni preizkus in vrzi kocke. Zapri številke, ki skupaj dajo vsoto meta. Spodaj odpri Žreb in izberi dvoboj za ogled rezultatov.","Start practice and roll the dice. Close tiles that add up to your roll. Open the bracket below and select a match to see the scores.")}</p></div>`:
      `<div class="tjoin ${invite?"tinvited":""}"><h3>${t("Imaš povabilo?","Have an invitation?")}</h3>
        <p>${t("Vpiši kodo gostitelja. Box in število rund določi gostitelj.","Enter the host’s code. The host sets the Box and number of rounds.")}</p>
        <label for="t36-code">${t("Koda turnirja","Tournament code")}</label>
        <div class="tentry"><input id="t36-code" spellcheck="false" autocomplete="off" placeholder="AB12CD34" autocapitalize="characters" maxlength="96" value="${esc(invite)}">
        ${tag("join",t("Pridruži se","Join"),invite?"primary":"")}</div>${cont&&read()?.code===cont?tag("resume",t("Nadaljuj","Resume")+" · "+esc(cont)):""}</div>`}
    </div>${terms()}`;
}
function preview(){
  const input=q("t36-size");if(!input)return;
  preset=input.value;
  const n=+preset, k=Math.ceil(Math.log2(n)), skip=2**k-n;
  panel.querySelectorAll("[data-size]").forEach(b=>b.setAttribute("aria-pressed",+b.dataset.size===n));
  q("t36-preview").textContent=(!Number.isInteger(n)||n<4||n>256)?t("Vpiši celo število od 4 do 256.","Enter a whole number from 4 to 256."):
    t("Število krogov","Stages")+"  "+k+"   ·   "+t("Dvoboji","Matches")+"  "+(n-1)+(skip?"   ·   "+t("Prosti prehodi","Byes")+"  "+skip:"");
}
function fillMessage(n,cap){
  const k=cap-n;
  return t(`Prijavljeni igralci · ${n}\nRačunalniški igralci · ${k}\nSkupaj · ${cap}\n\nZaprem prijave in začnem žreb?`,
           `Registered players · ${n}\nComputer players · ${k}\nTotal · ${cap}\n\nClose registration and start the draw?`);
}
function lobby(){
  const host=room.host===room.me,n=room.players.length,cap=room.size,k=cap-n;
  const mayFill=host&&k>0&&room.canFillAI;
  const info=host
    ?(k===0?t("Vsa mesta so zasedena. Žreb lahko začneš.","All seats are taken. You can start the draw.")
      :!room.canFillAI?t("Za dodajanje računalniških igralcev v Supabase zaženi turnir.sql v0.6.37. Brez njih lahko začneš s štirimi prijavljenimi.","Install turnir.sql v0.6.37 in Supabase to add computer players. You can start with four registered players without them.")
      :n>=4?t("Začni s prijavljenimi ali zapolni preostala mesta z računalniškimi igralci.","Start with the current players or fill the remaining seats with computer players.")
      :t("Počakaj na vsaj štiri prijave ali zapolni prosta mesta z računalniškimi igralci.","Wait for at least four sign-ups or fill the empty seats with computer players."))
    :t("Počakaj na žreb in pusti stran odprto. Gostitelj lahko prosta mesta zapolni z računalniškimi igralci.","Keep this page open for the draw. The host can fill open seats with computer players.");
  const pct=(100*n/cap).toFixed(3);
  return head(t("Spletni turnir","Online tournament"),t("Čakalnica","Lobby"),detailsText(),
    tag("leave",host?t("Prekliči turnir","Cancel tournament"):t("Zapusti","Leave"),"tquiet"))+
    `<div class="tlobby">
      <div class="tentry"><b id="t36-pin">${esc(room.code)}</b>${tag("share",t("Kopiraj povabilo","Copy invitation"))}</div>
      <div class="t37count" aria-live="polite">
        <div><b>${t("Prijave","Signed up")} ${n} / ${cap}</b><span>${t("Prosta mesta","Open seats")} · ${k}</span></div>
        <div class="t37bar" aria-hidden="true"><i style="width:${pct}%"></i></div>
      </div>
    </div>
    <div class="troster">${room.players.map(p=>`<div>${player(p)}<small>${p.id===room.host?t("Gostitelj","Host"):p.id===room.me?t("Ti","You"):""}</small></div>`).join("")}</div>
    <div class="t37start">
      <p>${info}</p>
      ${host?`<div>${tag("begin",t("Začni žreb","Start draw")+" · "+n,mayFill?"tquiet":"primary",n<4)}
      ${mayFill?tag("fill",t("Dopolni z AI in začni žreb","Fill with AI and start draw")+" · "+cap,"primary"):""}</div>`:""}
    </div>${terms()}`;
}
function detailsText(){return "Box 1–"+room.box+"  ·  "+room.rounds+" "+t("runde","rounds").replace("runde",room.rounds===3?"runde":"rund")}
function showBoard(){
  const b=room.board,m=current(),other=getPlayer(m.a===room.me?m.b:m.a),left=m.a===room.me?m.sa:m.sb,right=m.a===room.me?m.sb:m.sa;
  const total=sumOf(b.rolled), rolling=!total;
  const opts=[1,2,3,4].filter(d=>d!==b.dice).map(d=>`<option value="${d}">${d}</option>`).join("");
  return `<div class="tduel">
    <div class="tstage"><span>${offline?t("Preizkus","Practice"):esc(room.code)} · ${stage(b.r,room.players.length)} · ${t("Runda","Round")} ${b.round}/${room.rounds}</span>
    ${offline?"":'<time id="t36-clock"></time>'}</div>
    <div class="tpair">
      <div>${player(getPlayer(room.me))}<strong>${left.length?sumOf(left):"–"}</strong></div>
      <small>VS</small>
      <div>${player(other)}<strong>${right.length?sumOf(right):"–"}</strong></div>
    </div>
    <div class="tscores">${t("Tvoje runde","Your rounds")}  ${Array.from({length:room.rounds},(_,i)=>`<span class="${i===left.length?"tnow":""}">${left[i]??"–"}</span>`).join("")} <b>${t("Pribitek","Penalty")} +${fees[b.changes]}</b></div>
    <div class="twood">
      <div class="tgrid" style="--n:${room.box===9?9:Math.ceil(room.box/2)}">
      ${Array.from({length:room.box},(_,i)=>{const a=b.open.includes(i+1); return `<button type="button" data-tile="${i+1}" class="${a?"":"tshut"}" aria-pressed="false" ${a&&!rolling?"":"disabled"}>${i+1}</button>`}).join("")}
      </div>
      <div class="twell"><div class="dice" id="t36-tray"></div></div>
      <div class="tread"><div>${t("Cilj","Target")}<b>${total||"–"}</b></div><div>${t("Izbrano","Selected")}<b id="t36-picked">0</b></div><div>${t("Preostanek","Remaining")}<b>${sumOf(b.open)+fees[b.changes]}</b></div></div>
    </div>
    <div class="tact">${tag("roll",t("Vrzi kocke","Roll dice"),rolling?"primary":"",!rolling)}
    ${tag("close",t("Zapri izbrane","Close selected"),rolling?"":"primary",true)}</div>
    <p class="tnudge" role="status">${rolling?t("Vrzi kocke ali pred metom zamenjaj njihovo število.","Roll the dice or change the dice count first."):t("Izberi številke, ki skupaj dajo ","Pick tiles that add up to ")+total+"."}</p>
    <div class="tbottom"><div class="tentry"><label for="t36-dice">${t("Kocke","Dice")} <b>${b.dice}</b> →</label>
    <select id="t36-dice" ${!rolling||b.changes>=3?"disabled":""}>${opts}</select>
    ${tag("switch",b.changes<3?t("Menjava","Change")+" +"+[2,3,4][b.changes]:t("3 menjave","3 changes"),"",!rolling||b.changes>=3)}</div>
    ${tag("leave",t("Predaj","Forfeit"),"tquiet")}</div></div>`;
}
function panelHtml(){
  if(!room)return home();
  if(room.status==="lobby")return lobby();
  if(room.status==="cancelled")return head("LiMATO",t("Turnir je preklican","Tournament cancelled"),"",tag("back",t("Nazaj","Back")));
  if(room.board)return showBoard();
  const out=lost(),finished=room.status==="done",last=room.matches.filter(mine).at(-1);
  const title=finished?t("Rezultati turnirja","Tournament results"):out?t("Tvoj nastop se je končal","Your run has ended"):last&&last.a&&last.b?t("Čakamo na drugi rezultat","Waiting for the other score"):t("Čakamo na tekmeca","Waiting for your opponent");
  const desc=finished?detailsText()+"  ·  "+t("Igralcev ","Players ")+room.players.length:out?t("V živo lahko spremljaš pot do finala.","You can follow the remaining matches live."):t("Pusti stran odprto. Naslednji dvoboj se začne samodejno.","Keep this page open. Your next match starts automatically.");
  return head((offline?t("Preizkus","Practice"):esc(room.code))+"  ·  "+(finished?t("Konec turnirja","Event complete"):last?stage(last.r,room.players.length):"LiMATO"),title,desc,finished||out?tag("back",finished?t("Nov turnir","New tournament"):t("Zapri","Close"),"primary"):tag("leave",t("Predaj","Forfeit"),"tquiet"));
}
function paintDice(host,vals,animate){
  const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
  host.replaceChildren(...vals.map(v=>{
    if(animate&&!reduced)return cube(v);
    const wrap=document.createElement("div");wrap.className="cubeWrap";wrap.append(flatDie(v));return wrap;
  }));
  host.setAttribute("role","img");
  host.setAttribute("aria-label",t("Kocke ","Dice ")+vals.join(" + "));
}
function selection(){
  const b=room?.board;if(!b)return;
  const n=sumOf(picked);
  q("t36-picked").textContent=n;
  q("t36-picked").className=n>sumOf(b.rolled)?"tover":"";
  panel.querySelectorAll("[data-tile]").forEach(el=>el.setAttribute("aria-pressed",picked.includes(+el.dataset.tile)));
  q("t36-close").disabled=!n||n!==sumOf(b.rolled);
}
function tick(){
  const clock=q("t36-clock");if(!clock||!room?.board?.deadline)return;
  const secs=Math.max(0,Math.ceil((Date.parse(room.board.deadline)-Date.now()-offset)/1000));
  clock.textContent=String(Math.floor(secs/60)).padStart(2,"0")+":"+String(secs%60).padStart(2,"0");
  clock.className=secs<=15?"tover":"";
}
function focusPlayArea(){
  requestAnimationFrame(()=>{
    const el=lastPoint?q("t36-flash"):q("t36-live");
    if(!isActive()||!room||!el)return;
    const rect=el.getBoundingClientRect();
    if(rect.top<0||rect.bottom>innerHeight-30||room.status==="done")el.scrollIntoView({block:"start"});
  });
}
function lock(flag){
  
  for(const id of ["name","mode","rounds","playMode"]){
    const val=flag||(isPreview&&id==="playMode");
    if(q(id).disabled!==val)q(id).disabled=val;
  }
  if(isPreview)q("playMode").disabled=true;
  q("game").classList.toggle("tbusy",flag);
}
function render(force=false){
  if(!isActive())return;
  const b=room?.board, live=q("t36-live"), view=q("t36-results");
  panel.lang=lang();panel.dir="ltr";
  const oldDice=q("t36-dice")?.value;
  const sig=JSON.stringify([lang(),room?.code,room?.status,b,room?.status==="lobby"?room.players:null,b?current():room?.matches.filter(mine),lastPoint]);
  if(force||sig!==lastCard){
    lastCard=sig;
    openRules=!!q("t36-rules")?.open;
    const mixed=room?.players?.some(p=>p.ai);
    live.innerHTML=panelHtml()+(mixed?`<p class="t37note">${t("V tem turnirju sodelujejo tudi računalniški igralci.","This tournament includes computer players.")}</p>`:"");
    q("t36-how").innerHTML=rules();
    const status=q("t36-flash");status.hidden=!lastPoint;status.textContent=lastPoint;
    if(!room)preview();
    if(b){
      const tray=q("t36-tray");
      if(b.rolled.length)paintDice(tray,b.rolled,false);
      else {
        const hint=document.createElement("span");
        hint.className="twait";hint.textContent=t("Kocke na voljo","Ready to roll")+"  ·  "+b.dice;
        tray.append(hint);
      }
      if(oldDice&&Array.from(q("t36-dice").options).some(o=>o.value===oldDice))q("t36-dice").value=oldDice;
      selection();tick();
    }
  }
  view.hidden=!room?.matches?.length;
  if(!view.hidden)window.LBCTournamentView.render(view,room,lang());
  else if(view.firstChild)view.replaceChildren();
}
function delay(ms){return new Promise(resolve=>setTimeout(resolve,ms))}
function reset(keep=false){
  ++seq;const had=!!room;
  room=null;offline=false;picked=[];invite="";runId="";lastPoint="";lastCard="";
  if(had&&!keep)store(null);
  if(location.hash.startsWith("#turnir="))try{history.replaceState(null,"",location.pathname+location.search)}catch{}
  lock(false);message();
  if(!isPreview&&had&&!keep)window.LBCArenaV060?.readyForNext();
  if(isPreview)setTimeout(()=>q("playMode").disabled=true,0);
  render(true);
  if(had)q("game").scrollIntoView({block:"start"});
}
function diff(before,after,action){
  if(!before||before.status!=="playing"||!after.matches.length)return "";
  const old=before.board;
  const m=old&&after.matches.find(x=>x.r===old.r&&x.slot===old.slot);
  let txt="";
  if(m){
    const scores=m.a===after.me?m.sa:m.sb;
    if(scores.length>=old.round)txt=(action==="roll"&&after.lastRoll?.length?t("Ni kombinacije za ","No move for ")+sumOf(after.lastRoll)+". ":(action==="close"?t("Vse številke zaprte! ","All tiles closed! "):""))+t("Runda ","Round ")+old.round+" · "+scores[old.round-1]+t(" t."," pts.");
  }
  const game=after.matches.find(x=>x.win&&(x.a===after.me||x.b===after.me)&&!before.matches.find(y=>x.r===y.r&&y.slot===x.slot)?.win);
  if(game){
    const won=game.win===after.me;
    const end=won?(after.status==="done"?t("Pokal je tvoj!","You won the cup!"):t("Napreduješ!","You advance!")):t("Izpad v dvoboju.","Eliminated.");
    const reason=game.forfeit?(offline?t("Predaja. ","Forfeit. "):t("Predaja ali iztek časa. ","Forfeit or timeout. ")):game.tie?t("Odločil je žreb. ","Decided by draw. "):"";
    txt+=" "+reason+end;
  }
  return txt.trim();
}
function accept(data,action,before){
  if(!data.players&&before?.code===data.code&&data.version===before.version)data={...data,players:before.players,matches:before.matches};
  if(!Array.isArray(data.players)||!Array.isArray(data.matches))throw Error("LBC_INVALID");
  const changed=before?.board?.rev!==data.board?.rev||before?.board?.r!==data.board?.r||before?.status!==data.status;
  if(changed||!before){picked=[];lastPoint=""}
  if(action!=="get"||changed){
    const hint=diff(before,data,action);
    if(hint)lastPoint=hint;
  }
  room=data;
  if(data.status==="cancelled"){store(null)}
  else if(action!=="leave"||offline){
    if(offline)store(data.status==="done"?null:{code:"DEMO",runId,snapshot:data});
    else if(action!=="get"||!before)store({code:data.code});
  }
  const me=getPlayer(room.me);
  if(me&&(!before||action==="join")){
    q("mode").value=data.box;q("rounds").value=data.rounds;
    for(const id of ["mode","rounds"])q(id).dispatchEvent(new Event("change"));
    if(!window.LBCArenaV060?.arena?.permanent){
      q("name").value=me.name;q("arenaCountry").value=me.country;
      q("arenaCountry").dispatchEvent(new Event("change",{bubbles:true}));
    }
    lock(true);
  }
  if(!isPreview&&room.matches.length&&(lost()||room.status==="done"||action==="leave")){
    window.LBCArenaV060?.completedTournament(offline?runId:room.code);
  }
  if(action==="leave"&&!offline){reset();return}
  if(invite&&data.code===invite){
    invite="";try{history.replaceState(null,"",location.pathname+location.search)}catch{}
  }
  render();
  if(!before||before.status!==room.status||(!before.board&&room.board)||(!room.board&&before.board)||(lastPoint&&room.board&&before?.board?.rev!==room.board.rev))focusPlayArea();
}
function errorText(e){
  const msg=e?.message||String(e);
  const map={
    LBC_AUTH:t("Prijava je potekla. Osveži stran.","Your session expired. Reload the page."),
    LBC_INVALID:t("Preveri ime, državo in število igralcev.","Check your nickname, country and player count."),
    LBC_NOT_FOUND:t("Preveri kodo in uporabi isti brskalnik kot ob prijavi.","Check the code and use the same browser you joined with."),
    LBC_FULL:t("Turnir je poln.","The tournament is full."),
    LBC_CLOSED:t("Prijave za ta turnir so zaprte.","This tournament is closed."),
    LBC_HOST:t("To lahko stori le gostitelj.","Only the host can do this."),
    LBC_ROSTER:t("Seznam prijav se je spremenil. Preveri nova prosta mesta in znova potrdi žreb.","The player list has changed. Check the open seats and confirm the draw again."),
    LBC_MIN:t("Za začetek potrebujemo vsaj štiri igralce.","At least four players are needed."),
    LBC_STALE:t("Plošča se je spremenila. Osvežujem stanje.","Board changed. Refreshing."),
    LBC_MOVE:t("Ta poteza ni dovoljena.","That move is not allowed.")};
  if(e?.code==="PGRST202"||msg.includes("lbc_t36")||e?.code==="42883")return t("Spletni turnir še ni nameščen. Skrbnik naj v Supabase zažene turnir.sql. Preizkus deluje ločeno.","The host needs to install turnir.sql in Supabase. Practice is available separately.");
  return map[Object.keys(map).find(k=>msg.includes(k))]||t("Povezava je prekinjena. Preveri internet in poskusi znova.","Connection interrupted. Check your internet connection and try again.");
}
async function run(action,args={},demo=offline){
  const poll=action==="get"&&!!room;
  if(pending||(!isActive())||(poll&&net))return;
  if(!poll){
    pending=true;panel.setAttribute("aria-busy","true");panel.classList.add("tacting");
    message();
  }
  const id=++seq, old=room;
  if(!old&&!demo)q("playMode").disabled=true;
  const release=()=>{if(!old&&!room&&!demo&&!isPreview)q("playMode").disabled=q("name").disabled};
  if(!room&&demo&&action==="create")runId="practice-"+Date.now()+"-"+Math.random().toString(36).slice(2);
  if(old){args.code=old.code;if(old.board)args.rev=old.board.rev;if(old.version!=null&&["get","roll","switch","close","start","start_ai"].includes(action))args.version=old.version}
  if(poll)net=id;
  try{
    const reply=demo?window.LBCTournamentDemo.act(old,action,args):await window.LBCArenaDB.tournament(action,args);
    if(seq!==id||!isActive())return;
    if(reply.serverNow)offset=Date.parse(reply.serverNow)-Date.now();
    if(action==="roll"&&reply.lastRoll?.length&&q("t36-tray")){
      paintDice(q("t36-tray"),reply.lastRoll,true);
      window.LBCSound?.roll?.();
      if(!matchMedia("(prefers-reduced-motion: reduce)").matches)await delay(850);
      if(!reply.board?.rolled?.length)await delay(360);
    }
    if(id!==seq||!isActive())return;
    offline=demo;
    if(poll&&err&&(reply.status!=="lobby"||err!==t("Povabilo je kopirano. Pošlji ga prijateljem.","Invitation copied. Send it to your friends.")))message();
    accept(reply,action,old);
  }catch(e){
    if(id!==seq)return;
    if(!demo&&old&&e?.message?.includes("LBC_ROSTER")){
      try{
        const fresh=await window.LBCArenaDB.tournament("get",{code:old.code});
        if(id===seq&&isActive()){
          accept(fresh,"get",old);
          if(fresh.status==="lobby"){
            message(errorText(e));
            q("t36-msg")?.scrollIntoView({block:"nearest"});
          }
        }
      }catch{message(errorText(e))}
    }else if(!demo&&e?.message?.includes("LBC_NOT_FOUND")&&(old||action==="get")){
      if(old)reset();
      else {store(null);render(true)}
      message(t("V tem brskalniku nimaš več dostopa do turnirja. Preveri kodo in prijavo.","This browser no longer has access to that tournament. Check your code and sign-in."));
    }else{
      message(errorText(e),!!old&&!demo&&!e?.message?.includes("LBC_"));
      q("t36-msg")?.scrollIntoView({block:"nearest"});
    }
    if(demo)console.warn("Tournament practice",e);
  }finally{
    if(!poll){pending=false;panel.classList.remove("tacting");panel.removeAttribute("aria-busy")}
    release();
    if(net===id)net=0;
    if(id===seq)nextPoll=Date.now()+(err?4000:!room?.board?2600:7000);
  }
}
function start(kind){
  if(room)return;
  if(!isPreview&&!window.LBCArenaV060?.accountReady()){
    if(!q("v060RegisterOverlay")?.open)message(t("Počakaj na preverjanje računa.","Please wait for the account check."));
    return;
  }
  if(!window.LBCIdentity.validate())return;
  const args={name:q("name").value.trim().replace(/\s+/g," "),country:q("arenaCountry").value};
  if(kind==="join"){
    const input=q("t36-code"),v=input.value.trim().toUpperCase().split("#TURNIR=").at(-1).replace(/\s/g,"");
    if(!codeRx.test(v)){message(t("Vpiši 8-mestno kodo iz povabila.","Enter the 8-character invitation code."));input.focus();return}
    return run("join",{...args,code:v},false);
  }
  if(!q("t36-size").reportValidity())return;
  run("create",{...args,size:+preset,box:+q("mode").value,rounds:+q("rounds").value},kind==="demo");
}
async function onClick(e){
  const b=e.target.closest("button");
  if(!b||pending||b.disabled)return;
  if(b.dataset.size){q("t36-size").value=b.dataset.size;preview();return}
  if(b.dataset.tile){
    const n=+b.dataset.tile;
    if(!room?.board?.rolled?.length||!room.board.open.includes(n))return;
    picked=picked.includes(n)?picked.filter(x=>x!==n):[...picked,n];
    selection();return;
  }
  const id=b.id.slice(4);
  if(id==="local"){
    if(confirm(t("Spletni turnir se bo nadaljeval. Če si na potezi, čas še teče. Zaprem prikaz na tej napravi?","The online tournament continues and your clock may still run. Close it on this device?")))reset(true);
    return;
  }
  if(["demo","host","join"].includes(id))return start(id);
  if(id==="back"){reset();return}
  if(id==="resume"&&read()?.code)return run("get",{code:read().code},false);
  if(!room)return;
  if(id==="share"){
    const url=location.origin+location.pathname+"#turnir="+room.code;
    try{await navigator.clipboard.writeText(url);message(t("Povabilo je kopirano. Pošlji ga prijateljem.","Invitation copied. Send it to your friends."));
      const copyMsg=err;setTimeout(()=>{if(err===copyMsg)message()},5000)}
    catch{prompt(t("Kopiraj povezavo","Copy link"),url)}
    return;
  }
  if(id==="leave"){
    const lobby=room.status==="lobby",cancel=lobby&&room.me===room.host;
    if(confirm(cancel?t("Prekličem turnir za vse?","Cancel for everyone?"):lobby?t("Zapustiš čakalnico?","Leave the lobby?"):t("Želiš predati dvoboj in izpasti s turnirja?","Forfeit your match and leave the competition?")))return run(cancel?"cancel":"leave");
    return;
  }
  if(id==="fill"){
    if(room.status!=="lobby"||room.host!==room.me||!room.canFillAI||room.players.length>=room.size)return;
    if(confirm(fillMessage(room.players.length,room.size)))return run("start_ai");
    return;
  }
  if(id==="begin")return run("start");
  if(!room.board)return;
  if(id==="roll")return run("roll");
  if(id==="switch")return run("switch",{dice:+q("t36-dice").value});
  if(id==="close")return run("close",{tiles:picked.slice()});
}
function mode(){
  if(!isActive()&&room){q("playMode").value="tournament";return}
  const active=isActive();q("game").classList.toggle("tournament36",active);
  panel.hidden=!active;
  if(active){render(true)}else{++seq;message()}
}
function option(){
  const sel=q("playMode");
  if(isPreview)q("playModeLabel").textContent=t("Način igre","Game mode");
  let o=sel.querySelector('[value="tournament"]');
  if(!o){o=new Option("","tournament");sel.add(o)}
  o.textContent=t("🏆 Turnir","🏆 Tournament");
}
function gameHelp(){
  if(!isActive())return;
  const list=q("t36-how")?.querySelector("ol");
  if(!list)return;
  q("helpTitle").textContent=t("Turnir • Navodila","Tournament • How to play");
  q("helpBody").replaceChildren(list.cloneNode(true));
  q("helpBody").firstChild.id="t36-help-section";
  q("helpBody").parentElement.scrollTop=0;
}
function boot(){
  if(!q("playMode")||panel)return;
  option();
  panel=document.createElement("section");panel.id="t36";panel.hidden=true;
  panel.innerHTML='<p id="t36-msg" role="status" hidden></p><p id="t36-flash" role="status" hidden></p><div id="t36-live"></div><div id="t36-results" hidden></div><div id="t36-how"></div>';
  q("extrasMount").after(panel);
  panel.addEventListener("click",onClick);
  q("help")?.addEventListener("click",gameHelp);
  panel.addEventListener("keydown",ev=>{
    if(ev.key==="Enter"&&ev.target.id==="t36-code"){ev.preventDefault();q("t36-join")?.click()}
  });
  panel.addEventListener("input",e=>{
    if(e.target.id==="t36-size")preview();
    if(e.target.id==="t36-code")invite=e.target.value.trim().toUpperCase().split("#TURNIR=").at(-1);
  });
  q("playMode").addEventListener("change",mode);
  q("lang").addEventListener("change",()=>{option();if(isActive()){lastPoint="";message();render(true);if(!q("helpOverlay").hidden)gameHelp()}});
  if(isPreview){
    q("name").value="Lipe67";
    q("arenaCountry").value="SI";
    q("arenaCountry").dispatchEvent(new Event("change",{bubbles:true}));
  }
  if(isPreview||invite||previous?.code){
    q("playMode").value="tournament";q("playMode").dispatchEvent(new Event("change",{bubbles:true}));
    if(previous?.code&&(!invite||invite===previous.code)){
      let attempts=0;
      const resume=()=>{
        if(!isActive()||room||pending)return;
        if(!isPreview&&!window.LBCArenaV060?.arena.accountLoaded){
          if(++attempts<100)setTimeout(resume,120);
          return;
        }
        try{
          if(previous.code==="DEMO"&&previous.snapshot?.code==="DEMO"&&previous.snapshot?.status==="playing"&&previous.snapshot.board){
            offline=true;runId=previous.runId;accept(previous.snapshot,"resume",null)
          }else if(codeRx.test(previous.code))run("get",{code:previous.code},false);
        }catch{store(null);reset()}
      };resume();
    }
  }
  setInterval(()=>{
    if(!isActive()||!room||document.hidden)return;
    tick();
    if(!offline&&["playing","lobby"].includes(room.status)&&!pending&&!net&&Date.now()>=nextPoll)run("get");
  },400);
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)nextPoll=0});
  window.addEventListener("hashchange",()=>{
    if(room||pending)return;
    const c=location.hash.match(/^#turnir=([a-f0-9]{8})$/i);
    if(c){invite=c[1].toUpperCase();q("playMode").value="tournament";q("playMode").dispatchEvent(new Event("change"))}
  });
}
if(document.readyState==="complete")boot();else window.addEventListener("load",boot,{once:true});
})();
