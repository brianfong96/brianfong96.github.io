(() => {
  const R = window.BattleRules;
  const $ = (sel, el = document) => el.querySelector(sel);
  const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const SPRITES = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/";
  const still = (id) => `${SPRITES}${id}.png`;
  // Reduced motion gets the still sprite instead of the animated one.
  const moving = (id) => (calm ? still(id) : `${SPRITES}other/showdown/${id}.gif`);
  const OUT = "cubic-bezier(0.23, 1, 0.32, 1)";
  const wait = (ms) => new Promise((r) => setTimeout(r, calm ? Math.min(ms, 60) : ms));
  const play = (el, frames, opts) => {
    if (calm || !el) return Promise.resolve();
    return el.animate(frames, { easing: OUT, ...opts }).finished.catch(() => {});
  };
  const middle = (el) => {
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  };

  /* ---------- Particles: one canvas, only runs while something is on it ---------- */
  const fx = (() => {
    const canvas = $("#fx");
    const ctx = canvas.getContext("2d");
    let bits = [];
    let raf = 0;
    let last = 0;
    const size = () => {
      const d = Math.min(devicePixelRatio || 1, 2);
      canvas.width = innerWidth * d;
      canvas.height = innerHeight * d;
      ctx.setTransform(d, 0, 0, d, 0, 0);
    };
    addEventListener("resize", size);
    size();
    const tick = (now) => {
      const dt = Math.min((now - last) / 1000, 0.04);
      last = now;
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      bits = bits.filter((b) => (b.age += dt) < b.life);
      for (const b of bits) {
        if (b.age < 0) continue;
        b.vy += b.g * dt;
        b.vx *= 1 - b.drag * dt;
        b.vy *= 1 - b.drag * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        const t = b.age / b.life;
        ctx.globalAlpha = 1 - t * t;
        ctx.fillStyle = b.color;
        if (b.paper) {
          ctx.save();
          ctx.translate(b.x, b.y);
          ctx.rotate(b.age * b.spin);
          ctx.fillRect(-b.r, -b.r / 2, b.r * 2, b.r);
          ctx.restore();
        } else {
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.r * (1 + b.grow * t), 0, 7);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      raf = bits.length ? requestAnimationFrame(tick) : 0;
    };
    const add = (list) => {
      if (calm) return;
      bits.push(...list.map((b) => ({ age: 0, g: 0, drag: 0, grow: 0, spin: 0, ...b })));
      if (bits.length > 900) bits.splice(0, bits.length - 900);
      if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
    };
    const pick = (a) => a[Math.floor(Math.random() * a.length)];
    return {
      beam(from, to, colors, count = 90) {
        const travel = 0.45;
        add(Array.from({ length: count }, (_, i) => {
          const spread = 46;
          return {
            x: from.x, y: from.y, age: -(i / count) * 0.45, life: 0.6 + Math.random() * 0.25,
            vx: (to.x - from.x + (Math.random() - 0.5) * spread * 2) / travel,
            vy: (to.y - from.y + (Math.random() - 0.5) * spread * 2) / travel,
            r: 5 + Math.random() * 9, grow: 1.4, drag: 1.1, color: pick(colors),
          };
        }));
      },
      burst(at, colors, count = 60, speed = 420) {
        add(Array.from({ length: count }, () => {
          const a = Math.random() * 6.283;
          const v = speed * (0.35 + Math.random() * 0.65);
          return { x: at.x, y: at.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 260, drag: 1.8, r: 2.5 + Math.random() * 3, life: 0.9 + Math.random() * 0.7, color: pick(colors) };
        }));
      },
      confetti(at, colors, count = 90) {
        add(Array.from({ length: count }, () => ({
          x: at.x, y: at.y, vx: (Math.random() - 0.5) * 900, vy: -300 - Math.random() * 650, g: 1100, drag: 1.2,
          r: 5 + Math.random() * 4, life: 1.6 + Math.random(), spin: (Math.random() - 0.5) * 16, paper: true, color: pick(colors),
        })));
      },
    };
  })();
  const FIRE = ["#ffd23f", "#ff9a2e", "#ff5a1f", "#fff0b0"];
  const WATER = ["#e8f7ff", "#9bdcff", "#2f8fe0", "#ffffff"];
  const PARTY = ["#ff7a3d", "#4fb0f5", "#ffd23f", "#fffdf7"];

  /* ---------- Type text into a game box. The full text goes to screen readers once. ---------- */
  const typing = new WeakMap();
  function say(el, text) {
    clearInterval(typing.get(el));
    if (calm) { el.textContent = text; return; }
    // The untyped part is laid out but invisible, so the box never changes size mid-sentence.
    el.innerHTML = '<span aria-hidden="true"><span></span><span style="visibility:hidden"></span></span><span class="sr"></span>';
    const [typed, rest] = el.firstChild.children;
    const sr = el.lastChild;
    sr.textContent = text;
    sr.style.cssText = "position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)";
    rest.textContent = text;
    let i = 0;
    typing.set(el, setInterval(() => {
      i += 2;
      typed.textContent = text.slice(0, i);
      rest.textContent = text.slice(i);
      if (i >= text.length) clearInterval(typing.get(el));
    }, 22));
  }

  // Phones: line a game up between the timer and the tab bar.
  const phone = matchMedia("(max-width: 560px)");
  const fit = (el) => {
    if (phone.matches) el.scrollIntoView({ block: "start", behavior: calm ? "auto" : "smooth" });
  };

  /* ---------- Hero attacks ---------- */
  const heroSay = $("#hero-say");
  const fighters = { fire: $(".six"), water: $(".seven") };
  let attacking = false;
  $$("[data-attack]").forEach((btn) => btn.addEventListener("click", async () => {
    if (attacking) return;
    attacking = true;
    const kind = btn.dataset.attack;
    const target = fighters[kind === "fire" ? "water" : "fire"];
    const from = $("img", btn);
    const to = $("img", target);
    const dir = kind === "fire" ? 1 : -1;
    say(heroSay, kind === "fire" ? "Charizard used Flamethrower!" : "Squirtle used Water Gun!");
    play(from, [{ transform: "none" }, { transform: `translateX(${-14 * dir}px)`, offset: 0.3 }, { transform: `translateX(${36 * dir}px)`, offset: 0.55 }, { transform: "none" }], { duration: 700 });
    await wait(200);
    fx.beam(middle(from), middle(to), kind === "fire" ? FIRE : WATER);
    await wait(480);
    const bar = $(".hp span", target);
    bar.style.transform = `scaleX(${kind === "fire" ? 0.8 : 0.16})`;
    bar.style.backgroundColor = kind === "fire" ? "" : "#e8392f";
    say(heroSay, kind === "fire" ? "It's not very effective..." : "It's super effective! 7 beats 6.");
    await play(to, [0, -12, 12, -9, 9, -4, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 460, easing: "linear" });
    await wait(1100);
    bar.style.transform = "";
    bar.style.backgroundColor = "";
    attacking = false;
  }));

  /* ---------- Clock. Local time on purpose: every guest is in town. ---------- */
  const FOOD = new Date(2026, 11, 31, 19, 0, 0).getTime();
  const MIDNIGHT = new Date(2027, 0, 1, 0, 0, 0).getTime();
  const clock = $("#clock");
  const clockLabel = $("#clock-label");
  let wasBefore = Date.now() < MIDNIGHT;
  function tickClock() {
    const now = Date.now();
    if (now >= MIDNIGHT) {
      clockLabel.textContent = "Happy";
      clock.textContent = "2027!";
      if (wasBefore) { wasBefore = false; evolve(); }
      return;
    }
    clockLabel.textContent = now < FOOD ? "Food in" : "Midnight in";
    let s = Math.ceil(((now < FOOD ? FOOD : MIDNIGHT) - now) / 1000);
    const d = Math.floor(s / 86400);
    s %= 86400;
    const hms = [s / 3600, (s % 3600) / 60, s % 60].map((n) => String(Math.floor(n)).padStart(2, "0")).join(":");
    clock.textContent = (d ? `${d}d ` : "") + hms;
  }

  /* ---------- Section links and play-once moments ---------- */
  const links = $$(".bar-links a");
  const spy = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    links.forEach((a) => (a.hash === `#${e.target.id}` ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")));
  }), { rootMargin: "-45% 0px -50% 0px" });
  $$("main section").forEach((s) => spy.observe(s));

  // Phones hide the tab bar and timer while the opening battle screen is showing.
  new IntersectionObserver(([e]) => document.body.classList.toggle("in-hero", e.isIntersecting), { rootMargin: "-50% 0px 0px 0px" }).observe($("#top"));

  const once = (el, fn, threshold = 0.5) => {
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { io.disconnect(); fn(); }
    }, { threshold });
    io.observe(el);
  };

  /* ---------- Getting here ---------- */
  const lot = $("#lot");
  const park = () => {
    const width = lot.offsetWidth;
    $$(".bay .ball", lot).forEach((ball, i) => {
      play(ball, [{ transform: `translateX(${width}px) rotate(720deg)` }, { transform: "none" }], { duration: 900, delay: i * 170, fill: "backwards" });
    });
    // The fifth one is too late and rolls away again.
    play($(".late .ball", lot), [
      { transform: "translateX(140px) rotate(300deg)" }, { transform: "none", offset: 0.45 }, { transform: "none", offset: 0.6 }, { transform: "translateX(140px) rotate(300deg)" },
    ], { duration: 2400, delay: 800, fill: "both" });
  };
  if (calm) $(".late .ball").style.visibility = "hidden";
  once(lot, park);
  lot.addEventListener("click", park);

  const buzzBtn = $("#buzz");
  buzzBtn.addEventListener("click", async () => {
    const screen = $("#buzz-screen");
    const keys = $$(".keys span");
    buzzBtn.disabled = true;
    screen.textContent = "";
    for (const n of "115") {
      const key = keys[n - 1];
      key.classList.add("on");
      screen.textContent += n;
      await wait(190);
      key.classList.remove("on");
      await wait(130);
    }
    await wait(500);
    say(screen, "No answer? The buzzer might be broken. Message Brian.");
    buzzBtn.disabled = false;
  });

  $("#calendar").addEventListener("click", () => {
    const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//67 New Year//EN", "BEGIN:VEVENT", "UID:67-new-year-2026",
      "DTSTAMP:20261224T000000Z", "DTSTART:20261231T190000", "DTEND:20270101T003000", "SUMMARY:67 New Year: Pokémon battles and potluck",
      "LOCATION:6240 McKay Ave\\, Unit 602", "DESCRIPTION:Food at 7 pm. Pokémon cards are provided. Buzzer 115 (might be broken). 4 parking spots\\, first come first served.",
      "END:VEVENT", "END:VCALENDAR"].join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
    a.download = "67-new-year.ics";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });

  /* ---------- Feed Snorlax ---------- */
  const LINES = {
    food: "Snorlax ate the food. It wants seconds. Can you bring a dish?",
    drink: "Snorlax drank the whole Soda Pop. Can you bring drinks?",
    dessert: "Snorlax finished dessert first. Can you bring another?",
    snacks: "Snorlax ate every snack. Can you bring more?",
  };
  $$("[data-food]").forEach((btn) => btn.addEventListener("click", async () => {
    const snorlax = $("#snorlax");
    const icon = $("img", btn);
    const a = icon.getBoundingClientRect();
    const b = snorlax.getBoundingClientRect();
    if (!calm) {
      const fly = icon.cloneNode();
      fly.className = "flying";
      fly.style.left = `${a.left}px`;
      fly.style.top = `${a.top}px`;
      document.body.append(fly);
      const dx = b.left + b.width * 0.5 - a.left - 24;
      const dy = b.top + b.height * 0.3 - a.top - 24;
      await play(fly, [
        { transform: "none" },
        { transform: `translate(${dx * 0.55}px, ${Math.min(dy, 0) - 110}px) rotate(200deg) scale(1.5)`, offset: 0.55 },
        { transform: `translate(${dx}px, ${dy}px) rotate(380deg) scale(0.7)` },
      ], { duration: 620, easing: "linear" });
      fly.remove();
      play(snorlax, [{ transform: "none" }, { transform: "scale(1.07, 0.93)" }, { transform: "scale(0.97, 1.04)" }, { transform: "none" }], { duration: 420 });
    }
    say($("#snorlax-say"), LINES[btn.dataset.food]);
  }));

  /* ---------- Real-card HP checker ---------- */
  const checker = $("#checker");
  checker.addEventListener("submit", (e) => e.preventDefault());
  checker.addEventListener("input", () => {
    const values = $$("input", checker).map((i) => Math.max(0, Number(i.value) || 0));
    const total = values.reduce((s, v) => s + v, 0);
    const filled = values.filter(Boolean).length;
    const over = total > R.HP_LIMIT;
    $("#checker-fill").style.transform = `scaleX(${Math.min(total / R.HP_LIMIT, 1)})`;
    $(".meter", checker).classList.toggle("over", over);
    $("#checker-out").textContent = over
      ? `${total} HP. Over by ${total - R.HP_LIMIT}, swap a card.`
      : `${total} of ${R.HP_LIMIT} HP${filled === 6 ? ". Deck is good to go." : ""}`;
  });

  /* ---------- Pokémon cards ---------- */
  // Energy symbols: [circle colour, symbol colour, shape]
  const TYPES = {
    fire: ["#e8432b", "#fff", "M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 1-3-1-5 1-9z"],
    water: ["#2f8fe0", "#fff", "M12 3.500c3 4.500 5.500 7 5.500 10.500a5.500 5.500 0 0 1-11 0C6.500 10.500 9 8 12 3.500z"],
    grass: ["#3f9e3f", "#fff", "M5 19C4 9 10 5 19 5c0 9-4 15-12 13l5-7-6 6z"],
    lightning: ["#ffd21f", "#15183a", "M13.500 3 6 13.500h5L9.500 21 18 10h-5.500z"],
    fighting: ["#a8522a", "#fff", "M6 10a2 2 0 0 1 4-1 2 2 0 0 1 4 0 2 2 0 0 1 4 1v4a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5z"],
    psychic: ["#a03fa8", "#fff", "M3.500 12C6 7 18 7 20.500 12 18 17 6 17 3.500 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"],
    darkness: ["#2b3440", "#fff", "M14 4a8.500 8.500 0 1 0 6 12A8 8 0 0 1 14 4z"],
    normal: ["#f1eee4", "#15183a", "M12 3l2.300 5.700 6.200.3-4.500 4 1.500 6.500L12 16l-5.500 3.500L8 13 3.500 9l6.200-.3z"],
    dragon: ["#a38a1e", "#fff", "M4 5l8 4 8-4-3 7 1 7-6-3-6 3 1-7z"],
  };
  const sym = (type) => {
    const [s, g, d] = TYPES[type];
    return `<svg class="sym" style="--s:${s};--g:${g}" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  };
  const cap = (t) => t[0].toUpperCase() + t.slice(1);
  const ART = `${SPRITES}other/official-artwork/`;
  const STAGES = ["BASIC", "STAGE 1", "STAGE 2"];
  function face(c) {
    const cost = c.dmg >= 60 ? 2 : 1;
    const retreat = Math.min(3, Math.ceil(c.hp / 60));
    const no = String(c.id).padStart(3, "0");
    return `<span class="inner"><span class="front"><span class="c-body">
      <span class="c-head"><span class="c-stage">${STAGES[c.stage]}</span><b class="field-ring" data-stat="name">${c.name}</b><span class="c-hp field-ring" data-stat="hp">${c.hp}<i>HP</i></span><span class="c-type field-ring" data-stat="type">${sym(c.type)}</span></span>
      <span class="c-art"><span class="c-scene" style="background-image:url(cards/${c.type}.webp)"><img src="${ART}${c.id}.png" alt="" width="475" height="475" loading="lazy" style="animation-delay:-${c.id % 7 * 0.6}s"></span></span>
      <span class="c-no">NO. ${no} ${c.kind} Pokémon</span>
      <span class="c-move"><span class="c-cost">${sym(c.type).repeat(cost)}</span><span class="c-name">${c.attack}</span><span class="c-dmg field-ring" data-stat="damage">${c.dmg}<i>dmg</i></span></span>
      <span class="c-foot"><span class="field-ring" data-stat="weakness">weakness ${c.weak ? `${sym(c.weak)}<span class="c-times">×2</span>` : "none"}</span><span class="c-retreat">retreat ${sym("normal").repeat(retreat)}</span></span>
      <span class="c-print"><span>67 New Year practice card</span><span>${no} ★</span></span>
    </span></span><span class="back"></span></span>`;
  }
  const RING = '<svg class="ring" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><ellipse cx="50" cy="50" rx="50" ry="50" pathLength="1" transform="rotate(-100 50 50)"/><ellipse cx="50" cy="50" rx="50" ry="50" pathLength="1" transform="rotate(-100 50 50)"/></svg>';
  const circle = (el, stat) => $(`[data-stat=${stat}]`, el).insertAdjacentHTML("beforeend", RING);
  const clearRings = (root) => $$(".ring", root).forEach((r) => r.remove());
  // Which fields decide a round. `win` and `lose` are lists of card elements.
  function circleReason(reason, win, lose) {
    const all = [...win, ...lose];
    if (reason === "weakness") { win.forEach((el) => circle(el, "type")); lose.forEach((el) => circle(el, "weakness")); }
    if (reason === "hp" || reason === "even") all.forEach((el) => circle(el, "hp"));
    if (reason === "damage" || reason === "even") all.forEach((el) => circle(el, "damage"));
    if (reason === "same") all.forEach((el) => circle(el, "name"));
  }

  /* ---------- Two sprites clash (practice battle) ---------- */
  function clash(a, b, winner) {
    const lunge = (el, dir) => play(el, [{ transform: "none" }, { transform: `translateX(${-12 * dir}px)`, offset: 0.35 }, { transform: `translateX(${46 * dir}px)`, offset: 0.6 }, { transform: "none" }], { duration: 640 });
    const fall = (el) => play(el, [{ transform: "none", opacity: 1 }, { transform: "translateY(60%)", opacity: 0 }], { duration: 360, delay: 340, fill: "forwards" });
    if (winner === "tie") return Promise.all([lunge(a, 1), lunge(b, -1)]);
    return winner === "a" ? Promise.all([lunge(a, 1), fall(b)]) : Promise.all([lunge(b, -1), fall(a)]);
  }

  /* ---------- Rules walkthrough: a scripted 6 vs 6, then a real tiebreak ---------- */
  const walk = (() => {
    const root = $("#walk");
    const card = (id) => R.CARDS.find((c) => c.id === id);
    // Both decks are legal. The six rounds end 2 to 2 with two ties.
    const MINE = [7, 133, 149, 25, 3, 67].map(card);
    const RIVAL = [6, 197, 9, 25, 4, 67].map(card);
    const art = (c) => face(c);
    const label = (c) => `${c.name}, ${c.type}, ${c.hp} HP, attack ${c.dmg}, weak to ${c.weak || "nothing"}`;
    const down = (c) => `<div class="pcard tcard down" data-type="${c.type}">${art(c)}</div>`;
    const names = { a: "You win", b: "Rival wins", tie: "It's a tie" };
    const why = (a, b, { winner, reason }) => {
      const [w, l] = winner === "b" ? [b, a] : [a, b];
      return {
        weakness: `${l.name} is weak to ${w.type}, so ${w.name} wins${w.hp < l.hp ? `, even with ${l.hp - w.hp} less HP` : ""}!`,
        hp: `HP. ${w.name} has more, ${w.hp} to ${l.hp}, so ${w.name} wins!`,
        damage: `attack damage. ${w.name} hits harder, ${w.dmg} to ${l.dmg}, so ${w.name} wins!`,
        same: "it's the same card. No point, and both stay face up.",
        even: "same HP and same damage. No point, and both cards stay face up.",
      }[reason];
    };
    const light = (rule) => $$("#rule-list li").forEach((li) => li.classList.toggle("on", li.dataset.rule === rule));

    function frame(mine, theirs, { row, order = false }) {
      root.className = `walk${order ? " walk-order" : ""}`;
      root.innerHTML = `
        <p class="walk-label"><span>Rival's cards</span><b data-score="b">0 points</b></p>
        <div class="walk-row rival" style="--n:${theirs.length}" aria-hidden="true">${theirs.map(down).join("")}</div>
        <div class="walk-row self" style="--n:${mine.length}">${mine.map(row).join("")}</div>
        <p class="walk-label"><span>Your cards</span><b data-score="a">0 points</b></p>
        <div class="walk-spot" aria-hidden="true"></div>
        <div class="walk-foot"><p class="dialog" aria-live="polite"></p><div class="controls"></div></div>`;
    }
    const tell = (text) => say($(".dialog", root), text);
    // Show buttons and move focus to the first, unless this is the first paint.
    function choices(list, focus = true) {
      const box = $(".controls", root);
      box.replaceChildren(...list.map(([text, fn, quiet]) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = `btn${quiet ? " quiet" : ""}`;
        b.textContent = text;
        b.addEventListener("click", fn);
        return b;
      }));
      if (focus) box.firstChild?.focus({ preventScroll: true });
    }
    const lock = () => $$(".controls .btn", root).forEach((b) => (b.disabled = true));

    /* mode: "first" (scripted, guess the last two), "tiebreak" or "rematch" */
    function rounds(mine, theirs, mode, focus = true) {
      frame(mine, theirs, { row: down });
      light(null);
      const rowA = $(".self", root).children;
      const rowB = $(".rival", root).children;
      const spot = $(".walk-spot", root);
      const points = { a: 0, b: 0 };
      const upA = [];
      const upB = [];
      spot.innerHTML = down(mine[0]) + down(theirs[0]);
      let turn = 0;
      let busy = false;
      let dropLoser = () => {};

      const ready = (moveFocus = true) => {
        busy = false;
        rowA[turn].classList.add("next");
        choices([[`Flip card ${turn + 1}`, flip]], moveFocus);
      };
      async function flip() {
        if (busy) return;
        busy = true;
        lock();
        fit(root);
        dropLoser();
        light(null);
        clearRings(root);
        const [ca, cb] = [mine[turn], theirs[turn]];
        // Yours is on the left of the large pair, the rival's on the right.
        spot.innerHTML = down(ca) + down(cb);
        spot.offsetWidth; // paint them face down before turning them over
        const both = [rowA[turn], rowB[turn], ...spot.children];
        rowA[turn].classList.remove("next");
        both.forEach((el) => el.classList.remove("down"));
        await wait(560);
        const result = R.duel(ca, cb);
        if (mode === "first" && turn >= 4) {
          tell(`Your ${ca.name} against ${cb.name}. Who wins this one?`);
          choices(["a", "b", "tie"].map((g) => [{ a: "I win", b: "Rival wins", tie: "Tie" }[g], () => {
            lock();
            resolve(ca, cb, result, g === result.winner ? "You got it! " : `Not quite. ${names[result.winner]}. `);
          }]));
          return;
        }
        if (mode === "first") return walkThrough(ca, cb, result);
        resolve(ca, cb, result, "");
      }
      /* The first four rounds go rule by rule, circling each field before moving on. */
      function walkThrough(ca, cb, result) {
        const cards = [rowA[turn], rowB[turn], ...spot.children];
        const checkDamage = () => { lock(); clearRings(root); resolve(ca, cb, result, ""); };
        const checkHp = () => {
          if (result.reason === "hp") return checkDamage();
          clearRings(root);
          light("hp");
          cards.forEach((el) => circle(el, "hp"));
          tell(`Rule 2: HP. Both have ${ca.hp}, so check damage.`);
          choices([["Check damage", checkDamage]]);
        };
        if (result.reason === "weakness" || result.reason === "same") return resolve(ca, cb, result, "");
        light("weakness");
        cards.forEach((el) => { circle(el, "type"); circle(el, "weakness"); });
        tell("Rule 1: compare each weakness with the other card's type. No match, so check HP.");
        choices([["Check HP", checkHp]]);
      }
      async function resolve(ca, cb, result, lead) {
        const { winner, reason } = result;
        light(reason === "even" ? "same" : reason);
        const cards = { a: [rowA[turn], spot.children[0]], b: [rowB[turn], spot.children[1]] };
        circleReason(reason, cards[winner === "b" ? "b" : "a"], cards[winner === "b" ? "a" : "b"]);
        const rule = { weakness: 1, hp: 2, damage: 3, same: 4, even: 4 }[reason];
        tell(`${lead}Rule ${rule}: ${why(ca, cb, result)}`);
        if (winner !== "b") upA.push(ca);
        if (winner !== "a") upB.push(cb);
        dropLoser = () => {};
        if (winner !== "tie") {
          points[winner]++;
          const lost = cards[winner === "a" ? "b" : "a"];
          const up = winner === "a" ? -1 : 1;
          const [rowCard, bigCard] = cards[winner];
          rowCard.style.zIndex = 2;
          // The winning card strikes: up or down on the table, sideways in the large pair.
          play(bigCard, [{ transform: "none" }, { transform: `translateX(${-34 * up}px) rotate(${-4 * up}deg)`, offset: 0.45 }, { transform: "none" }], { duration: 620 });
          const hit = play(rowCard, [{ transform: "none" }, { transform: `translateY(${-8 * up}%)`, offset: 0.25 }, { transform: `translateY(${34 * up}%) scale(1.04)`, offset: 0.5 }, { transform: "none" }], { duration: 620 });
          lost.forEach((el) => play(el, [0, -7, 7, -5, 5, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 340, delay: 280, easing: "linear" }));
          await hit;
          rowCard.style.zIndex = "";
          // Leave the loser readable for a moment, or until the next click.
          const timer = setTimeout(() => dropLoser(), 3200);
          dropLoser = () => { clearTimeout(timer); lost.forEach((el) => el.classList.add("down")); };
        } else {
          [...cards.a, ...cards.b].forEach((el) => play(el, [{ transform: "none" }, { transform: "scale(1.05)" }, { transform: "none" }], { duration: 420 }));
          await wait(420);
        }
        for (const side of ["a", "b"]) $(`[data-score=${side}]`, root).textContent = `${points[side]} point${points[side] === 1 ? "" : "s"}`;
        turn++;
        if (turn < mine.length) ready();
        else choices([["Count the points", count]]);
      }
      function count() {
        dropLoser();
        light(null);
        const score = `${points.a} to ${points.b}`;
        const end = R.settle({ pointsA: points.a, pointsB: points.b, upA, upB, tiebreak: mode === "tiebreak" });
        const over = [["Start over", () => rounds(MINE, RIVAL, "first")], ["Try your own deck", () => {
          $("#battle").scrollIntoView();
          $("#battle .pcard")?.focus({ preventScroll: true });
        }, true]];
        if (end === "tiebreak") {
          tell(`It's tied, ${score}! You each pick up your ${upA.length} face-up cards. The face-down ones are out.`);
          choices([["Pick them up", () => arrange(upA, upB)]]);
        } else if (end === "rematch") {
          tell(`Tied again, ${score}! Now you both reshuffle all 6 cards and have a rematch.`);
          choices([["Reshuffle and rematch", () => rounds(R.shuffle(MINE), R.shuffle(RIVAL), "rematch")]]);
        } else if (end === "nobody") {
          tell(`Tied ${score}, and you both have the same Pokémon left. Nobody wins, but you can battle again.`);
          choices(over);
        } else {
          tell(end === "a" ? `You win ${score}! You take a chip from your rival.` : `Rival wins ${points.b} to ${points.a}. You hand over a chip.`);
          if (end === "a") fx.confetti(middle($(".self", root)), PARTY);
          choices(over);
        }
      }
      $(".self", root).addEventListener("click", (e) => { if (e.target.closest(".next")) flip(); });
      if (mode === "first") tell("6 cards each, face down. Flip the first pair.");
      else if (mode === "tiebreak") tell("Same rules, just these cards. Flip the first pair.");
      else tell("All 6 cards are back, in a new order. Flip the first pair.");
      ready(focus);
    }

    /* Tiebreak set-up: you choose the order of the cards you still had face up. */
    function arrange(mine, theirs) {
      const order = mine.slice();
      let held = -1;
      frame(order, theirs, { row: () => "", order: true });
      const rowEl = $(".self", root);
      const draw = (focus) => {
        rowEl.innerHTML = order.map((c, i) => `<button type="button" class="pcard tcard" data-i="${i}" data-type="${c.type}" aria-pressed="${i === held}" aria-label="Position ${i + 1}: ${label(c)}">${art(c)}</button>`).join("");
        if (focus != null) rowEl.children[focus].focus({ preventScroll: true });
      };
      rowEl.addEventListener("click", (e) => {
        const el = e.target.closest(".tcard");
        if (!el) return;
        const i = +el.dataset.i;
        if (held < 0) { held = i; draw(i); return; }
        const j = held;
        held = -1;
        [order[i], order[j]] = [order[j], order[i]];
        draw(i);
        if (i === j) return;
        const gap = rowEl.children[i].offsetLeft - rowEl.children[j].offsetLeft;
        play(rowEl.children[i], [{ transform: `translateX(${-gap}px)` }, { transform: "none" }], { duration: 280 });
        play(rowEl.children[j], [{ transform: `translateX(${gap}px)` }, { transform: "none" }], { duration: 280 });
      });
      draw();
      tell("Put your cards in any order. Tap two to swap them, then place them face down.");
      choices([["Place face down", async () => {
        lock();
        [...rowEl.children].forEach((el) => el.classList.add("down"));
        await wait(600);
        rounds(order, R.shuffle(theirs), "tiebreak");
      }]]);
    }
    return { start: () => rounds(MINE, RIVAL, "first", false) };
  })();
  walk.start();

  /* ---------- Practice battle ---------- */
  const game = $("#game");
  const help = $("#battle-help");
  const byId = (id) => R.CARDS.find((c) => c.id === id);
  const describe = (c) => `${c.name}, ${c.type}, ${c.hp} HP, ${c.dmg} damage${c.weak ? `, weak to ${c.weak}` : ""}`;
  let picked = [];
  let myDeck = [];
  let rivalDeck = [];

  function showPick() {
    help.textContent = "Pick 6 cards without going over 670 HP.";
    game.innerHTML = `
      <div class="pool">${R.CARDS.map((c) => `<button class="pcard" type="button" data-id="${c.id}" data-type="${c.type}" aria-label="${describe(c)}">${face(c)}</button>`).join("")}</div>
      <div class="tray">
        <div><div class="meter"><span></span></div><output aria-live="polite"></output></div>
        <div class="controls">
          <button class="btn quiet" type="button" data-do="random">Pick for me</button>
          <button class="btn" type="button" data-do="go">Use this deck</button>
        </div>
      </div>`;
    const draw = () => {
      const total = R.totalHp(picked);
      $$(".pcard", game).forEach((el) => {
        const card = byId(+el.dataset.id);
        const on = picked.includes(card);
        el.setAttribute("aria-pressed", on);
        el.disabled = !on && (picked.length === R.DECK_SIZE || total + card.hp > R.HP_LIMIT);
      });
      $(".meter span", game).style.transform = `scaleX(${total / R.HP_LIMIT})`;
      const stuck = picked.length < R.DECK_SIZE && !R.CARDS.some((c) => !picked.includes(c) && total + c.hp <= R.HP_LIMIT);
      $("output", game).textContent = `${picked.length} of 6 cards, ${total} of 670 HP${stuck ? ". No card fits, so take one out." : ""}`;
      $("[data-do=go]", game).disabled = !R.isLegal(picked);
    };
    $(".pool", game).addEventListener("click", (e) => {
      const el = e.target.closest(".pcard");
      if (!el) return;
      const card = byId(+el.dataset.id);
      picked = picked.includes(card) ? picked.filter((c) => c !== card) : [...picked, card];
      draw();
    });
    $("[data-do=random]", game).addEventListener("click", () => { picked = R.randomDeck(); draw(); });
    $("[data-do=go]", game).addEventListener("click", () => {
      myDeck = picked.slice();
      rivalDeck = R.randomDeck();
      showOrder(myDeck, rivalDeck, false);
    });
    draw();
  }

  function showOrder(mine, theirs, tiebreak) {
    let order = mine.slice();
    let held = -1;
    help.textContent = tiebreak
      ? "Tied! Only the face-up cards battle again. Tap two cards to swap them."
      : "Choose your order. Tap two cards to swap them. The left card flips first.";
    game.innerHTML = `<div class="hand order"></div>
      <div class="controls" style="justify-content:center">
        ${tiebreak ? "" : '<button class="btn quiet" type="button" data-do="back">Change deck</button>'}
        <button class="btn" type="button" data-do="go">Place face down</button>
      </div>`;
    const hand = $(".hand", game);
    fit(help);
    const draw = (focus) => {
      hand.innerHTML = order.map((c, i) => `<button class="pcard" type="button" data-i="${i}" data-type="${c.type}" aria-pressed="${i === held}" aria-label="Position ${i + 1}: ${describe(c)}">${face(c)}</button>`).join("");
      if (focus != null) hand.children[focus].focus({ preventScroll: true });
    };
    hand.addEventListener("click", (e) => {
      const el = e.target.closest(".pcard");
      if (!el) return;
      const i = +el.dataset.i;
      if (held < 0) { held = i; draw(i); return; }
      const j = held;
      held = -1;
      if (i === j) { draw(i); return; }
      const before = [i, j].map((k) => hand.children[k].getBoundingClientRect());
      [order[i], order[j]] = [order[j], order[i]];
      draw(i);
      const slide = (k, from, to) => play(hand.children[k], [{ transform: `translate(${from.left - to.left}px, ${from.top - to.top}px)` }, { transform: "none" }], { duration: 280 });
      slide(i, before[1], before[0]);
      slide(j, before[0], before[1]);
    });
    $("[data-do=back]", game)?.addEventListener("click", showPick);
    $("[data-do=go]", game).addEventListener("click", async (e) => {
      e.currentTarget.disabled = true;
      [...hand.children].forEach((c, i) => setTimeout(() => c.classList.add("down"), calm ? 0 : i * 60));
      await wait(850);
      showBattle(order, R.shuffle(theirs), tiebreak);
    });
    draw();
  }

  const REASON = {
    weakness: (w, l) => `${l.name} is weak to ${w.type}. ${w.name} wins!`,
    hp: (w, l) => `No weakness. ${w.name} has more HP, ${w.hp} to ${l.hp}.`,
    damage: (w, l) => `HP is tied. ${w.name} hits harder, ${w.dmg} to ${l.dmg}.`,
  };

  function showBattle(mine, theirs, tiebreak) {
    help.textContent = "You are on the orange side. Flip a card.";
    const row = (cards) => cards.map((c) => `<div class="pcard down" data-type="${c.type}">${face(c)}</div>`).join("");
    game.innerHTML = `
      <div class="arena">
        <p class="row-label">Rival's cards</p>
        <div class="hand rival" aria-hidden="true">${row(theirs)}</div>
        <div class="field"><div class="mine"></div><div class="foe"></div><span class="tag you">You 0</span><span class="tag them">Rival 0</span></div>
        <div class="hand self" aria-hidden="true">${row(mine)}</div>
        <p class="row-label">Your cards</p>
        <div class="arena-foot"><p class="dialog" aria-live="polite"></p><button class="btn big" type="button">Flip card 1</button></div>
      </div>`;
    const text = $(".dialog", game);
    const btn = $(".arena-foot .btn", game);
    const slots = [$(".mine", game), $(".foe", game)];
    const upA = [];
    const upB = [];
    let turn = 0;
    let a = 0;
    let b = 0;
    fit($(".arena", game));
    say(text, "Your rival wants to battle!");
    btn.focus({ preventScroll: true });

    const flip = async () => {
      btn.disabled = true;
      const [ca, cb] = [mine[turn], theirs[turn]];
      const [ea, eb] = [$(".self", game).children[turn], $(".rival", game).children[turn]];
      clearRings(game);
      ea.classList.remove("down");
      eb.classList.remove("down");
      await wait(420);
      slots[0].innerHTML = `<img src="${moving(ca.id)}" alt="${ca.name}">`;
      slots[1].innerHTML = `<img src="${moving(cb.id)}" alt="${cb.name}">`;
      const [ia, ib] = slots.map((s) => s.firstChild);
      say(text, `Go, ${ca.name}! Rival sent out ${cb.name}.`);
      play(ia, [{ opacity: 0, transform: "translateX(-60px)" }, { opacity: 1, transform: "none" }], { duration: 360 });
      play(ib, [{ opacity: 0, transform: "translateX(60px)" }, { opacity: 1, transform: "none" }], { duration: 360 });
      await wait(1100);
      const { winner, reason } = R.duel(ca, cb);
      circleReason(reason, [winner === "b" ? eb : ea], [winner === "b" ? ea : eb]);
      if (winner === "tie") {
        upA.push(ca); upB.push(cb);
        say(text, reason === "same" ? "Same card! It's a tie, so both stay face up." : "Same HP and damage. It's a tie, so both stay face up.");
      } else if (winner === "a") {
        a++; upA.push(ca);
        say(text, REASON[reason](ca, cb));
      } else {
        b++; upB.push(cb);
        say(text, REASON[reason](cb, ca));
      }
      await clash(ia, ib, winner);
      if (winner !== "tie") {
        const loser = winner === "a" ? ib : ia;
        loser.style.opacity = 0;
        fx.burst(middle(slots[winner === "a" ? 1 : 0]), PARTY, 26, 260);
        (winner === "a" ? eb : ea).classList.add("down");
      }
      $(".tag.you", game).textContent = `You ${a}`;
      $(".tag.them", game).textContent = `Rival ${b}`;
      turn++;
      if (turn < mine.length) {
        await wait(400);
        btn.textContent = `Flip card ${turn + 1}`;
        btn.disabled = false;
        btn.focus({ preventScroll: true });
        return;
      }
      await wait(1300);
      finish();
    };

    const next = (label, fn) => {
      btn.removeEventListener("click", flip);
      btn.textContent = label;
      btn.onclick = fn;
      btn.disabled = false;
      btn.focus({ preventScroll: true });
    };
    const finish = () => {
      const result = R.settle({ pointsA: a, pointsB: b, upA, upB, tiebreak });
      const fresh = () => { picked = []; showPick(); };
      if (result === "a") {
        say(text, `You win ${a} to ${b}! You take 1 chip.`);
        fx.confetti(middle($(".field", game)), PARTY);
        next("Battle again", fresh);
      } else if (result === "b") {
        say(text, `Rival wins ${b} to ${a}. You hand over 1 chip.`);
        next("Battle again", fresh);
      } else if (result === "tiebreak") {
        say(text, `Tied ${a} to ${b}! Pick up your face-up cards and go again.`);
        next("Start tiebreak", () => showOrder(upA, upB, true));
      } else if (result === "rematch") {
        say(text, `Tied again, ${a} to ${b}. Reshuffle all your cards for a rematch.`);
        next("Rematch", () => showOrder(R.shuffle(myDeck), rivalDeck, false));
      } else {
        say(text, "You both have the same Pokémon left. Nobody wins.");
        next("Battle again", fresh);
      }
    };
    btn.addEventListener("click", flip);
  }
  showPick();

  /* ---------- Prizes and chips ---------- */
  once($("#cash"), () => {
    $("#cash").classList.add("go");
    fx.confetti(middle($("#cash")), PARTY, 60);
  }, 0.7);

  const felt = $("#felt");
  const chipSay = $("#chip-say");
  let chips = 3;
  const PER_STACK = 5;
  felt.innerHTML = '<div class="stack"></div><div class="stack"></div>';
  const addChip = (i, animate) => {
    const el = document.createElement("span");
    el.className = "chip";
    el.style.bottom = `${(i % PER_STACK) * 12}px`;
    felt.children[Math.floor(i / PER_STACK)].append(el);
    if (animate && !calm) {
      el.classList.add("new");
      el.offsetWidth; // start the drop from the raised position
      el.classList.remove("new");
    }
  };
  const setChipButtons = () => {
    $("[data-chip=win]").disabled = chips === 0 || chips === 10;
    $("[data-chip=lose]").disabled = chips === 0;
    $("[data-chip=shot]").disabled = chips !== 0;
    felt.setAttribute("aria-label", `${chips} chip${chips === 1 ? "" : "s"}`);
  };
  for (let i = 0; i < chips; i++) addChip(i);
  $$("[data-chip]").forEach((btn) => btn.addEventListener("click", () => {
    const kind = btn.dataset.chip;
    if (kind === "lose") {
      chips--;
      const el = $$(".chip:not(.gone)", felt).pop();
      el.classList.add("gone");
      setTimeout(() => el.remove(), 380);
    } else {
      addChip(chips, true);
      chips++;
    }
    setChipButtons();
    const count = `${chips} chip${chips === 1 ? "" : "s"}`;
    say(chipSay, chips === 0 ? "You're out of chips! 1 shot gets you 1 chip."
      : kind === "shot" ? "Down it goes. You're back in with 1 chip."
      : kind === "win" ? `You won a chip! You have ${count}.` : `You lost a chip. You have ${count}.`);
  }));
  setChipButtons();

  /* ---------- Midnight: 2026 evolves into 2027 ---------- */
  const stage = $("#evolve");
  const evolveBtn = $("#evolve-btn");
  const evolveSay = $("#evolve-say");
  let evolving = false;
  async function evolve() {
    if (evolving) return;
    evolving = true;
    evolveBtn.disabled = true;
    stage.classList.remove("done");
    const m26 = $(".m26");
    const m27 = $(".m27");
    say(evolveSay, "What? 2026 is evolving!");
    await wait(900);
    if (!calm) {
      const white = "brightness(0) invert(1)";
      [m26, m27].forEach((m) => { m.style.transition = "none"; m.style.filter = white; });
      // The two silhouettes trade places, faster each time.
      for (let step = 520, big = m27, small = m26; step > 70; step *= 0.8, [big, small] = [small, big]) {
        play(small, [{ opacity: 1, transform: "scale(1)" }, { opacity: 0, transform: "scale(0.6)" }], { duration: step, fill: "forwards" });
        await play(big, [{ opacity: 0, transform: "scale(0.6)" }, { opacity: 1, transform: "scale(1)" }], { duration: step, fill: "forwards" });
      }
    }
    stage.classList.add("done");
    [m26, m27].forEach((m) => {
      m.getAnimations().forEach((x) => x.cancel());
      m.style.filter = "";
      m.style.transition = "";
    });
    play($(".y7"), [{ transform: "translateY(-45%)" }, { transform: "none" }], { duration: 600 });
    play(m27, [{ filter: "brightness(3)", transform: "scale(1.15)" }, { filter: "brightness(1)", transform: "none" }], { duration: 700 });
    say(evolveSay, "Congratulations! Your 2026 evolved into 2027!");
    m26.alt = "";
    m27.alt = "Sandshrew, Pokédex number 27";
    const r = stage.getBoundingClientRect();
    for (let i = 0; i < 9 && !calm; i++) {
      const colors = [FIRE, WATER, PARTY][i % 3];
      fx.burst({ x: r.left + r.width * (0.08 + Math.random() * 0.84), y: r.top + r.height * (0.05 + Math.random() * 0.6) }, colors, 70, 460);
      await wait(230);
    }
    evolveBtn.textContent = "Play it again";
    evolveBtn.disabled = false;
    evolving = false;
  }
  evolveBtn.addEventListener("click", evolve);

  tickClock();
  setInterval(tickClock, 1000);
})();
