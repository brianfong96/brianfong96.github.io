/* House rules for the 67 New Year battles. No DOM in here, so tests can run it in Node. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.BattleRules = factory();
})(typeof self !== "undefined" ? self : this, function () {
  const HP_LIMIT = 670;
  const DECK_SIZE = 6;

  // Demo cards: stats are simplified. `weak` is the type that beats this card.
  const CARDS = [
    { id: 6, name: "Charizard", type: "fire", weak: "water", hp: 170, dmg: 160 },
    { id: 7, name: "Squirtle", type: "water", weak: "lightning", hp: 60, dmg: 20 },
    { id: 9, name: "Blastoise", type: "water", weak: "lightning", hp: 160, dmg: 120 },
    { id: 4, name: "Charmander", type: "fire", weak: "water", hp: 70, dmg: 30 },
    { id: 3, name: "Venusaur", type: "grass", weak: "fire", hp: 160, dmg: 110 },
    { id: 1, name: "Bulbasaur", type: "grass", weak: "fire", hp: 70, dmg: 20 },
    { id: 25, name: "Pikachu", type: "lightning", weak: "fighting", hp: 60, dmg: 30 },
    { id: 26, name: "Raichu", type: "lightning", weak: "fighting", hp: 120, dmg: 90 },
    { id: 27, name: "Sandshrew", type: "fighting", weak: "psychic", hp: 70, dmg: 30 },
    { id: 67, name: "Machoke", type: "fighting", weak: "psychic", hp: 100, dmg: 60 },
    { id: 448, name: "Lucario", type: "fighting", weak: "psychic", hp: 130, dmg: 100 },
    { id: 94, name: "Gengar", type: "psychic", weak: "darkness", hp: 130, dmg: 100 },
    { id: 197, name: "Umbreon", type: "darkness", weak: "grass", hp: 110, dmg: 80 },
    { id: 133, name: "Eevee", type: "normal", weak: "fighting", hp: 60, dmg: 20 },
    { id: 143, name: "Snorlax", type: "normal", weak: "fighting", hp: 150, dmg: 130 },
    { id: 149, name: "Dragonite", type: "dragon", weak: null, hp: 160, dmg: 140 },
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
     upA / upB are the cards still face up. */
  function settle({ pointsA, pointsB, upA, upB, tiebreak }) {
    if (pointsA !== pointsB) return pointsA > pointsB ? "a" : "b";
    if (sameCards(upA, upB)) return "nobody";
    return tiebreak ? "rematch" : "tiebreak";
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
