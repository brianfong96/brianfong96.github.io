const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const puppeteer = require('puppeteer');
const R = require('../Surprises/Pokemon/2026/battle-rules.js');

const root = path.resolve(__dirname, '..');
const shots = process.env.SHOTS_DIR;
const executablePath = [
    process.env.PUPPETEER_EXECUTABLE_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
].find((candidate) => candidate && fs.existsSync(candidate));
const types = { '.css': 'text/css', '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
const card = (id) => R.CARDS.find((c) => c.id === id);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function testRules() {
    // The rules walkthrough: legal decks, one round per rule, then a 2 to 2 tie.
    const mine = [7, 133, 149, 25, 3, 67].map(card);
    const rival = [6, 197, 9, 25, 4, 67].map(card);
    assert.ok(R.isLegal(mine) && R.isLegal(rival));
    const results = mine.map((c, i) => R.duel(c, rival[i]));
    assert.deepEqual(results.map((r) => r.reason), ['weakness', 'hp', 'damage', 'same', 'weakness', 'same']);
    assert.deepEqual(results.map((r) => r.winner), ['a', 'b', 'a', 'tie', 'b', 'tie']);

    assert.deepEqual(R.duel(card(6), card(7)), { winner: 'b', reason: 'weakness' });
    assert.deepEqual(R.duel(card(7), card(6)), { winner: 'a', reason: 'weakness' });
    assert.deepEqual(R.duel(card(143), card(133)), { winner: 'a', reason: 'hp' });
    assert.deepEqual(R.duel(card(9), card(149)), { winner: 'b', reason: 'damage' });
    assert.deepEqual(R.duel(card(25), card(25)), { winner: 'tie', reason: 'same' });

    const s = (pointsA, pointsB, a, b) =>
        R.settle({ pointsA, pointsB, upA: a.map(card), upB: b.map(card) });
    assert.equal(s(4, 2, [6], [7]), 'a');
    assert.equal(s(2, 4, [6], [7]), 'b');
    assert.equal(s(3, 3, [6, 7, 9], [1, 3, 4]), 'tiebreak');
    assert.equal(s(1, 1, [6, 25], [1, 25]), 'tiebreak', 'a second tie keeps going with the face-up cards');
    assert.equal(s(0, 0, [133], [7]), 'nobody', 'different cards that can only tie cannot loop forever');
    assert.equal(s(3, 3, [6, 7, 9], [9, 6, 7]), 'nobody');

    for (let i = 0; i < 500; i++) assert.ok(R.isLegal(R.randomDeck()));
    const biggest = R.CARDS.slice().sort((a, b) => b.hp - a.hp).slice(0, 6);
    assert.equal(R.isLegal(biggest), false, 'the HP limit must matter');
}

async function testPage(browser, base, viewport, name) {
    const page = await browser.newPage();
    await page.setViewport(viewport);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const shot = async (label) => shots && page.screenshot({ path: path.join(shots, `${name}-${label}.png`) });
    const press = (sel) => page.$eval(sel, (e) => e.click());
    const text = (sel) => page.$eval(sel, (e) => (e.querySelector('.sr') || e).textContent);

    await page.goto(base + '/Surprises/Pokemon/2026/', { waitUntil: 'load' });
    await sleep(2200);
    await shot('hero');
    await page.click('.seven');
    await sleep(480);
    await shot('attack');
    await sleep(600);
    assert.match(await text('#hero-say'), /super effective/);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert.ok(overflow <= 0, `${name} overflows by ${overflow}px`);

    for (const id of ['here', 'potluck', 'rules', 'battle', 'prizes', 'midnight']) {
        await page.evaluate((i) => document.getElementById(i).scrollIntoView({ behavior: 'instant' }), id);
        await sleep(id === 'here' ? 3800 : 1500);
        await shot(id);
        assert.equal(await page.$eval('.bar-links', (e) => getComputedStyle(e).visibility), 'visible', `${name}: nav hidden at #${id}`);
    }
    // Rules walkthrough: four explained flips, two guesses, then the tiebreak.
    const walkSay = () => text('#walk .dialog');
    const walkPress = async (label) => {
        await page.waitForFunction((l) => [...document.querySelectorAll('#walk .btn')].some((b) => b.textContent === l && !b.disabled), { timeout: 6000 }, label);
        await page.$$eval('#walk .btn', (els, l) => els.find((b) => b.textContent === l).click(), label);
    };
    // On phones the game must fit between the timer and the tab bar, with no text cut off.
    const fits = async (sel, when) => {
        if (name === 'desktop') return;
        await sleep(700);
        const r = await page.evaluate((q) => {
            const box = (e) => document.querySelector(e).getBoundingClientRect();
            const el = document.querySelector(q);
            const d = el.querySelector('.dialog');
            const kids = [...el.querySelectorAll('.pcard, .btn, .dialog, .field')].map((k) => k.getBoundingClientRect()).filter((k) => k.height);
            return { top: box(q).top - box('.bar-clock').bottom, bottom: box('.bar-links').top - box(q).bottom, inside: kids.every((k) => k.bottom <= box(q).bottom + 1 && k.right <= innerWidth), text: d.scrollHeight - d.clientHeight, spill: el.scrollHeight - el.clientHeight };
        }, sel);
        assert.ok(r.top >= -1 && r.bottom >= -1 && r.inside && r.text <= 1 && r.spill <= 1, `${name}: ${when} does not fit ${JSON.stringify(r)}`);
    };
    const showWalk = () => page.evaluate(() => document.querySelector('#walk').scrollIntoView({ behavior: 'instant', block: 'end' }));
    await showWalk();
    await shot('walk-start');
    const rules = ['weakness', 'hp', 'damage', 'same'];
    for (let i = 0; i < 4; i++) {
        await walkPress(`Flip card ${i + 1}`);
        if (i === 1 || i === 2) {
            await page.waitForFunction(() => document.querySelectorAll('#walk .walk-row [data-stat=weakness] .ring').length === 2, { timeout: 4000 });
            if (i === 1) { await sleep(700); await shot('walk-check'); }
            await walkPress('Check HP');
        }
        if (i === 2) await walkPress('Check damage');
        await page.waitForFunction((r) => document.querySelector('#rule-list .on')?.dataset.rule === r, { timeout: 4000 }, rules[i]);
        await fits('#walk', `round ${i + 1}`);
        if (i === 0 || i === 2) { await sleep(500); if (name === 'desktop') await showWalk(); await shot(`walk-${i + 1}`); }
    }
    await walkPress('Flip card 5');
    await walkPress('I win');
    assert.match(await walkSay(), /^Not quite\. Rival wins\. Rule 1: Venusaur is weak to fire/);
    await fits('#walk', 'the guess answer');
    await walkPress('Flip card 6');
    await sleep(900);
    await shot('walk-guess');
    await walkPress('Tie');
    assert.match(await walkSay(), /^You got it!/);
    await walkPress('Count the points');
    assert.match(await walkSay(), /tied, 2 to 2! You each pick up your 4/);
    assert.equal(await page.$$eval('#walk .self .down', (e) => e.length), 2, 'only the two losing cards are face down');
    await walkPress('Pick them up');
    await press('#walk .self .tcard:nth-child(1)');
    await press('#walk .self .tcard:nth-child(3)');
    assert.match(await page.$eval('#walk .self .tcard:nth-child(3)', (e) => e.getAttribute('aria-label')), /Squirtle/);
    await fits('#walk', 'the tiebreak set-up');
    await shot('walk-tiebreak');
    // Fix the rival's order so this set ties 1 to 1, which leaves 3 cards each.
    await page.evaluate(() => { BattleRules.shuffle = (l) => [25, 4, 197, 67].map((id) => l.find((c) => c.id === id)); });
    await walkPress('Place face down');
    for (let i = 1; i <= 4; i++) await walkPress(`Flip card ${i}`);
    await walkPress('Count the points');
    assert.match(await walkSay(), /^Tied again, 1 to 1! Pick up only your 3 face-up cards/);
    await fits('#walk', 'the second tie');
    await shot('walk-again');
    await page.evaluate(() => { BattleRules.shuffle = (l) => l.slice(); });
    await walkPress('Pick them up');
    assert.equal(await page.$$eval('#walk .self .tcard', (e) => e.length), 3, 'only face-up cards carry on');
    await walkPress('Place face down');
    for (let i = 1; i <= 3; i++) await walkPress(`Flip card ${i}`);
    await walkPress('Count the points');
    assert.match(await walkSay(), /You win|Rival wins|Tied/);
    await sleep(700);
    await shot('walk-end');
    await page.evaluate(() => document.querySelector('.after').scrollIntoView({ behavior: 'instant', block: 'end' }));
    await sleep(500);
    await shot('after');

    // Every section link is on screen, and the timer is not inside the phone tab bar.
    const nav = await page.evaluate(() => {
        const box = (e) => e.getBoundingClientRect();
        return {
            seen: [...document.querySelectorAll('.bar-links a')].every((a) => box(a).left >= 0 && box(a).right <= innerWidth && box(a).bottom <= innerHeight && box(a).height >= 44),
            fits: [...document.querySelectorAll('.bar-links a')].every((a) => a.scrollWidth <= a.clientWidth),
            tabsTop: box(document.querySelector('.bar-links')).top,
            clockBottom: box(document.querySelector('.bar-clock')).bottom
        };
    });
    assert.ok(nav.seen && nav.fits, `${name}: a section link is cut off`);
    if (name !== 'desktop') assert.ok(nav.tabsTop > viewport.height - 80 && nav.clockBottom < 50);

    // Going over the limit is reported on the real-card checker.
    await page.$$eval('#checker input', (els) => els.forEach((el) => {
        el.value = 120;
        el.dispatchEvent(new Event('input', { bubbles: true }));
    }));
    assert.equal(await text('#checker-out'), '720 HP. Over by 50, swap a card.');

    // Chips: lose all three, then a shot buys one back.
    for (let i = 0; i < 3; i++) await press('[data-chip=lose]');
    assert.equal(await page.$eval('[data-chip=lose]', (e) => e.disabled), true);
    await press('[data-chip=shot]');
    assert.equal(await page.$eval('#felt', (e) => e.getAttribute('aria-label')), '1 chip');

    // Play a whole battle to a result.
    await page.evaluate(() => document.getElementById('battle').scrollIntoView({ behavior: 'instant' }));
    await press('[data-do=random]');
    await sleep(300);
    await shot('picked');
    await press('[data-do=go]');
    await press('.hand .pcard:nth-child(1)');
    await press('.hand .pcard:nth-child(4)');
    await sleep(500);
    await shot('order');
    await press('[data-do=go]');
    for (let i = 1; i <= 6; i++) {
        await page.waitForFunction((n) => {
            const b = document.querySelector('.arena-foot .btn');
            return b && !b.disabled && b.textContent === `Flip card ${n}`;
        }, { timeout: 9000 }, i);
        if (name === 'desktop') await page.evaluate(() => document.querySelector('.arena').scrollIntoView({ behavior: 'instant', block: 'center' }));
        if (i === 1 || i === 4) await fits('.arena', `practice flip ${i}`);
        await press('.arena-foot .btn');
        if (i === 3) { await sleep(1300); await shot('flip'); }
    }
    await page.waitForFunction(() => /again|tiebreak/i.test(document.querySelector('.arena-foot .btn').textContent), { timeout: 9000 });
    await sleep(500);
    await shot('result');
    assert.match(await text('.arena .dialog'), /win|Tied|Nobody/i);

    await page.evaluate(() => document.getElementById('midnight').scrollIntoView({ behavior: 'instant' }));
    await press('#evolve-btn');
    await page.waitForFunction(() => document.querySelector('#evolve').classList.contains('done'), { timeout: 12000 });
    await sleep(900);
    await shot('evolved');
    assert.match(await text('#evolve-say'), /evolved into 2027/);
    assert.deepEqual(errors, []);
    const broken = await page.$$eval('img', (els) => els.filter((e) => e.complete && !e.naturalWidth).map((e) => e.src));
    if (broken.length) console.warn(`${name}: images did not load`, broken);
    await page.close();
}

(async () => {
    testRules();
    const server = http.createServer((req, res) => {
        let p = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
        if (p.endsWith('/')) p += 'index.html';
        const file = path.resolve(root, '.' + p);
        if (!file.startsWith(root + path.sep) || !fs.existsSync(file)) return res.writeHead(404).end();
        res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
        fs.createReadStream(file).pipe(res);
    });
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    // One browser each, so both sizes can run at the same time.
    const [one, two, three] = await Promise.all([0, 1, 2].map(() => puppeteer.launch({ headless: true, executablePath })));
    try {
        const base = `http://127.0.0.1:${server.address().port}`;
        await Promise.all([
            testPage(one, base, { width: 1440, height: 900 }, 'desktop'),
            testPage(two, base, { width: 390, height: 664, isMobile: true, hasTouch: true }, 'phone'),
            testPage(three, base, { width: 320, height: 568, isMobile: true, hasTouch: true }, 'small')
        ]);
        console.log('pokemon-2026: rules, desktop and phone passed');
    } finally {
        await Promise.all([one.close(), two.close(), three.close()]);
        server.close();
    }
})().catch((e) => { console.error(e); process.exit(1); });
