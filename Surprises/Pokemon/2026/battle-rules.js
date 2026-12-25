/* House rules for the 67 New Year battles. No DOM in here, so tests can run it in Node. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.BattleRules = factory();
})(typeof self !== "undefined" ? self : this, function () {
  const HP_LIMIT = 670;
  const DECK_SIZE = 6;

  // Demo cards: stats are simplified. `weak` is the type that beats this card.
  const CARDS = [
    { id: 6, stage: 2, kind: "Flame", name: "Charizard", attack: "Fire Spin", type: "fire", weak: "water", hp: 150, dmg: 200 },
    { id: 7, stage: 0, kind: "Tiny Turtle", name: "Squirtle", attack: "Water Gun", type: "water", weak: "lightning", hp: 60, dmg: 20 },
    { id: 9, stage: 2, kind: "Shellfish", name: "Blastoise", attack: "Hydro Pump", type: "water", weak: "lightning", hp: 160, dmg: 120 },
    { id: 4, stage: 0, kind: "Lizard", name: "Charmander", attack: "Ember", type: "fire", weak: "water", hp: 70, dmg: 30 },
    { id: 3, stage: 2, kind: "Seed", name: "Venusaur", attack: "Solar Beam", type: "grass", weak: "fire", hp: 160, dmg: 110 },
    { id: 1, stage: 0, kind: "Seed", name: "Bulbasaur", attack: "Vine Whip", type: "grass", weak: "fire", hp: 70, dmg: 20 },
    { id: 25, stage: 0, kind: "Mouse", name: "Pikachu", attack: "Thunder Shock", type: "lightning", weak: "fighting", hp: 60, dmg: 30 },
    { id: 26, stage: 1, kind: "Mouse", name: "Raichu", attack: "Thunderbolt", type: "lightning", weak: "fighting", hp: 120, dmg: 90 },
    { id: 27, stage: 0, kind: "Mouse", name: "Sandshrew", attack: "Scratch", type: "fighting", weak: "psychic", hp: 70, dmg: 30 },
    { id: 67, stage: 1, kind: "Superpower", name: "Machoke", attack: "Karate Chop", type: "fighting", weak: "psychic", hp: 100, dmg: 60 },
    { id: 448, stage: 1, kind: "Aura", name: "Lucario", attack: "Aura Sphere", type: "fighting", weak: "psychic", hp: 130, dmg: 100 },
    { id: 94, stage: 2, kind: "Shadow", name: "Gengar", attack: "Shadow Ball", type: "psychic", weak: "darkness", hp: 130, dmg: 100 },
    { id: 197, stage: 1, kind: "Moonlight", name: "Umbreon", attack: "Feint Attack", type: "darkness", weak: "grass", hp: 110, dmg: 80 },
    { id: 133, stage: 0, kind: "Evolution", name: "Eevee", attack: "Quick Attack", type: "normal", weak: "fighting", hp: 60, dmg: 20 },
    { id: 143, stage: 0, kind: "Sleeping", name: "Snorlax", attack: "Body Slam", type: "normal", weak: "fighting", hp: 150, dmg: 130 },
    { id: 149, stage: 2, kind: "Dragon", name: "Dragonite", attack: "Dragon Claw", type: "dragon", weak: null, hp: 160, dmg: 140 },
  ];

  const totalHp = (deck) => deck.reduce((sum, c) => sum + c.hp, 0);
  const isLegal = (deck) => deck.length === DECK_SIZE && totalHp(deck) <= HP_LIMIT;

  /* winner: "a" | "b" | "tie"; reason: "weakness" | "hp" | "damage" | "same" | "even" */
  function duel(a, b) {
    if (a.id === b.id) return { winner: "tie", reason: "same" };
    const aHits = b.weak === a.type;
    const bHits = a.weak === b.type;
    if (aHits !== bHits) return { winner: aHits ? "a" : "b", reason: "weakness" };
    if (a.hp !== b.hp) return { winner: a.hp > b.hp ? "a" : "b", reason: "hp" };
    if (a.dmg !== b.dmg) return { winner: a.dmg > b.dmg ? "a" : "b", reason: "damage" };
    return { winner: "tie", reason: "even" };
  }

  const sameCards = (x, y) => {
    const key = (d) => d.map((c) => c.id).sort((m, n) => m - n).join();
    return key(x) === key(y);
  };

  /* What happens once every card in this set has battled.
     upA / upB are the cards still face up. A tie is always replayed with only those cards,
     as many times as it takes, unless no order of them could ever produce a winner. */
  function settle({ pointsA, pointsB, upA, upB }) {
    if (pointsA !== pointsB) return pointsA > pointsB ? "a" : "b";
    const stuck = upA.every((a) => upB.every((b) => duel(a, b).winner === "tie"));
    return stuck || sameCards(upA, upB) ? "nobody" : "tiebreak";
  }

  function shuffle(list, rand = Math.random) {
    const out = list.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  /* A random legal deck that uses most of the HP allowance. */
  function randomDeck(rand = Math.random) {
    for (;;) {
      const deck = shuffle(CARDS, rand).slice(0, DECK_SIZE);
      if (isLegal(deck) && totalHp(deck) >= 540) return deck;
    }
  }

  return { HP_LIMIT, DECK_SIZE, CARDS, totalHp, isLegal, duel, sameCards, settle, shuffle, randomDeck };
});
