// After the gate there are only two colours: cream and dark green. The next one starts softly behind the words and the navbar and
// spreads from there over the scene. Between two cream scenes only a warm light passes. [from, to] is where on the page that happens;
// between a light and a dark colour it starts when the old words have gone.
const hex = h => [h >> 16 & 255, h >> 8 & 255, h & 255].map(v => v / 255), CREAM = 0xF1E8D4, GREEN = 0x0E3325;
export const ROOMS = [
  { from: 0, to: 0, wall: CREAM },          // copies become one
  { from: 3.24, to: 3.46, wall: CREAM },    // scams burn
  { from: 3.54, to: 3.76, wall: CREAM },    // old posts fall away
  { from: 3.87, to: 4.1, wall: CREAM },     // what is left is clear
  { from: 4.18, to: 4.42, wall: CREAM },    // twenty are yours
  { from: 4.955, to: 5.2, wall: GREEN },    // the bell
  { from: 5.945, to: 6.2, wall: CREAM },    // every card has another side
  { from: 6.9, to: 7.32, wall: GREEN },     // the real thing: the phones
  { from: 7.6, to: 7.94, wall: CREAM },     // the door is built
].map(r => ({ ...r, wall: hex(r.wall) }));
export const roomAt = u => { let i = 0; while (i < ROOMS.length - 1 && u >= ROOMS[i + 1].from) i++; const b = ROOMS[i], a = ROOMS[Math.max(0, i - 1)]; return { a, b, k: b.to > b.from ? Math.min(1, (u - b.from) / (b.to - b.from)) : 1 }; };
