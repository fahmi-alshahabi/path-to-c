/**
 * Draws the site's pictures as clean elevations in daylight greys, like an architect's
 * model, with only the home that matters in colour:
 *   - src/partials/street.html: a terrace climbing a hill, one house per EPC band from G up
 *     to A. C, the goal, is the green one with its lights on and its door open;
 *   - public/img/types/*.svg: one drawing per property type, and one of a gas boiler, for
 *     the guides.
 * Attributes only, with no styles or scripts, so they pass the strict CSP.
 *
 *   node scripts/illustrations.mjs            (from web/)
 */
import { mkdirSync, writeFileSync } from "node:fs";

const W = 1600;
const H = 540;
const HOUSE = 112;
const STEP = 35;
const FACADE = 146;
const FIRST_X = 772;
const FIRST_BASE = 440;

const GREEN = "#0b7350";
const GREEN_TRIM = "#4fa585";
/** Quiet greys that alternate, so neighbours stay distinct without competing. */
const WALLS = ["#e6eaea", "#dce1e2"];
const TRIM = "#f3f5f5";

const BANDS = ["G", "F", "E", "D", "C", "B", "A"].map((letter, i) => ({
  letter,
  goal: letter === "C",
  wall: letter === "C" ? GREEN : WALLS[i % 2],
  trim: letter === "C" ? GREEN_TRIM : TRIM,
  lit: letter === "C" ? [0, 1, 2] : [],
}));

const FRAME = "#ffffff";
const LIT = "#ffe5a8";
const LIT_SHADE = "#ffd684";
const GLASS = "#b9c3c6";
const GLASS_SHADE = "#a9b5b9";
const SLATE = "#a7b1b5";
const SLATE_EDGE = "#bcc5c8";
const GROUND_FILL = "#dfe4e5";
const KERB = "#cbd3d5";
const DOOR = "#7d8a8f";
const INK = "#15191b";

const n = (x) => Number(x.toFixed(1));
const rect = (x, y, w, h, fill, extra = "") =>
  `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${fill}"${extra}/>`;
const poly = (points, fill, extra = "") =>
  `<polygon points="${points.map(([x, y]) => `${n(x)},${n(y)}`).join(" ")}" fill="${fill}"${extra}/>`;

/** A two-over-two sash window with a stone sill. */
function sash(x, y, w, h, lit) {
  return [
    rect(x - 3, y - 3, w + 6, h + 6, FRAME),
    rect(x, y, w, h, lit ? LIT : GLASS),
    // The upper pane catches the sky, or the shade of a blind when lit.
    rect(x, y, w, h * 0.36, lit ? LIT_SHADE : GLASS_SHADE),
    rect(x, y + h / 2 - 1.2, w, 2.4, FRAME),
    rect(x + w / 2 - 1, y, 2, h, FRAME),
    rect(x - 5, y + h + 3, w + 10, 4, FRAME),
  ].join("");
}

function chimney(x, y) {
  return [
    rect(x, y, 22, 40, "#c6cecf"),
    rect(x, y, 7, 40, "#b3bdc0"),
    rect(x - 2, y, 26, 4, "#d6dcdd"),
    ...[2, 9, 16].map((dx) => rect(x + dx, y - 9, 4.5, 9, "#b3bdc0")),
  ].join("");
}

/** A canted bay with a lead roof, as on most Bristol terraces. */
function bay(x, y, lit) {
  const w = 44;
  const h = 50;
  const glass = lit ? LIT : GLASS;
  const shade = lit ? LIT_SHADE : GLASS_SHADE;
  return [
    poly(
      [
        [x - 3, y],
        [x + 5, y - 10],
        [x + w - 5, y - 10],
        [x + w + 3, y],
      ],
      SLATE,
    ),
    rect(x, y, w, h, FRAME),
    rect(x + 3, y + 4, 8, 30, glass),
    rect(x + 14, y + 4, 16, 30, glass),
    rect(x + 33, y + 4, 8, 30, glass),
    rect(x + 3, y + 4, 8, 10, shade),
    rect(x + 14, y + 4, 16, 10, shade),
    rect(x + 33, y + 4, 8, 10, shade),
    rect(x + 14, y + 18, 16, 2, FRAME),
    rect(x, y + 38, w, h - 38, "#eef1f1"),
  ].join("");
}

function door(x, y, h, goal) {
  const w = 22;
  const parts = [
    rect(x - 4, y - 14, w + 8, h + 14, FRAME),
    `<path d="M${n(x)} ${n(y - 3)}a${w / 2} ${w / 2} 0 0 1 ${w} 0z" fill="${goal ? LIT : GLASS_SHADE}"/>`,
  ];
  if (goal) {
    // The open door: a lit hall, with the door leaf swung inwards.
    parts.push(
      rect(x, y, w, h, "#ffefc6"),
      rect(x, y, 6, h, DOOR),
      rect(x + 6, y, w - 6, h * 0.2, "#ffe09a"),
    );
  } else {
    parts.push(
      rect(x, y, w, h, DOOR),
      rect(x + 4, y + 5, 5.5, 14, "#93a0a5"),
      rect(x + 12.5, y + 5, 5.5, 14, "#93a0a5"),
      `<circle cx="${n(x + w - 4)}" cy="${n(y + h * 0.56)}" r="1.6" fill="#ffffff"/>`,
    );
  }
  parts.push(
    rect(x - 5, y + h, w + 10, 5, "#eef1f1"),
    rect(x - 8, y + h + 5, w + 16, 6, "#cfd6d8"),
  );
  return parts.join("");
}

function house(band, i) {
  const x = FIRST_X + i * HOUSE;
  const base = FIRST_BASE - i * STEP;
  const top = base - FACADE;
  const eaves = top;
  const roof = 36;
  const isLit = (k) => band.lit.includes(k);
  return `<g>
    ${chimney(x + HOUSE - 30, eaves - roof - 14)}
    ${poly(
      [
        [x - 2, eaves + 2],
        [x - 2, eaves - 1],
        [x + 8, eaves - roof],
        [x + HOUSE - 4, eaves - roof],
        [x + HOUSE + 2, eaves - 1],
        [x + HOUSE + 2, eaves + 2],
      ],
      SLATE,
    )}
    ${rect(x + 8, eaves - roof, HOUSE - 12, 3, SLATE_EDGE)}
    ${rect(x, eaves + 2, HOUSE, FACADE + STEP - 2, band.wall)}
    ${rect(x, eaves + 2, HOUSE, 7, INK, ' opacity="0.07"')}
    ${rect(x - 2, eaves - 1, HOUSE + 4, 4, FRAME)}
    ${rect(x, eaves + 68, HOUSE, 3, band.trim)}
    ${sash(x + 17, eaves + 20, 24, 38, isLit(0))}
    ${sash(x + 70, eaves + 20, 24, 38, isLit(1))}
    ${bay(x + 10, base - 56, isLit(2))}
    ${door(x + 73, base - 46, 46, band.goal)}
    ${rect(x + HOUSE - 2.5, eaves + 2, 2.5, FACADE, INK, ' opacity="0.08"')}
  </g>`;
}

/** The pavement's height at a given x: it slopes while the houses step. */
const slope = STEP / HOUSE;
const pavement = (x) => FIRST_BASE + 3 - (x - FIRST_X - HOUSE) * slope;

function tree(x, y, r, dark, light) {
  return `${rect(x - 2.5, y - r * 0.6, 5, r * 1.6, "#bcc5c8")}<circle cx="${n(x)}" cy="${n(y - r * 1.2)}" r="${r}" fill="${dark}"/><circle cx="${n(x + r * 0.28)}" cy="${n(y - r * 1.42)}" r="${n(r * 0.62)}" fill="${light}"/>`;
}

/** A far terrace: pitched roofs, party-wall stacks and the odd lit window. */
function terrace([x, y, w, count], wall, roof, window) {
  const h = w * 1.5;
  let out = "";
  for (let k = 0; k < count; k++) {
    const hx = x + k * w;
    const hy = y - k * w * 0.12;
    out += rect(hx, hy, w + 0.5, h * 1.6, wall);
    out += poly(
      [
        [hx - 0.5, hy],
        [hx + w * 0.12, hy - w * 0.36],
        [hx + w, hy - w * 0.36],
        [hx + w + 0.5, hy],
      ],
      roof,
    );
    out += rect(hx + w * 0.78, hy - w * 0.62, w * 0.17, w * 0.34, roof);
    for (const [dx, dy] of [
      [0.2, 0.24],
      [0.6, 0.24],
      [0.2, 0.78],
      [0.6, 0.78],
    ]) {
      const on = (k * 5 + dx * 10 + dy * 30 + x) % 7 < 1.6;
      out += rect(hx + w * dx, hy + w * dy, w * 0.18, w * 0.28, on ? window : roof);
    }
  }
  return out;
}

/** The "to let" board every British landlord knows, outside the C house. */
function board(x) {
  const y = pavement(x) + 6;
  return `${rect(x, y - 106, 4, 106, "#ffffff")}${rect(x - 48, y - 104, 48, 27, "#ffffff")}${rect(x - 48, y - 81, 48, 4, GREEN_TRIM)}<text x="${n(x - 24)}" y="${n(y - 87)}" text-anchor="middle" font-size="12" font-weight="700" fill="${INK}">TO LET</text>`;
}

const endX = FIRST_X + BANDS.length * HOUSE;
const houses = BANDS.map((b, i) => house(b, i)).join("\n");
const letters = BANDS.map((b, i) => {
  const cx = FIRST_X + i * HOUSE + HOUSE / 2;
  const y = pavement(cx) + 47;
  return `<text x="${n(cx)}" y="${n(y)}" text-anchor="middle" font-size="${b.goal ? 40 : 28}" font-weight="800" fill="${b.goal ? GREEN : "#7d888d"}">${b.letter}</text>`;
}).join("");

const goalIndex = BANDS.findIndex((b) => b.goal);
const goalX = FIRST_X + goalIndex * HOUSE;

const svg = `<svg class="street" viewBox="0 0 ${W} ${H}" role="img" aria-label="A street of seven terraced houses climbing a hill, one for each energy band from G at the bottom to A at the top. The band C house is green, with its lights on and its door open." focusable="false">
  ${terrace([70, 424, 26, 7], "#eceff0", "#e0e5e6", "#dbe1e2")}
  ${terrace([316, 418, 26, 8], "#eceff0", "#e0e5e6", "#dbe1e2")}
  ${terrace([574, 412, 26, 6], "#eceff0", "#e0e5e6", "#dbe1e2")}
  <path d="M0 470C180 432 380 446 560 452S760 430 900 402V540H0z" fill="#edf0f0"/>
  ${terrace([150, 470, 36, 5], "#e4e8e9", "#d3dadb", "#d3dadb")}
  ${terrace([420, 478, 36, 6], "#e4e8e9", "#d3dadb", "#d3dadb")}
  <path d="M0 516C190 482 420 494 600 508S780 492 900 466V540H0z" fill="#e6eaeb"/>
  ${tree(92, 512, 24, "#cdd5d6", "#dbe1e2")}${tree(372, 506, 20, "#cdd5d6", "#dbe1e2")}${tree(676, 512, 28, "#cdd5d6", "#dbe1e2")}
  ${tree(endX + 26, pavement(endX) + 4, 32, "#cdd5d6", "#dbe1e2")}
${houses}
  ${poly(
    [
      [FIRST_X - 190, H],
      [FIRST_X, pavement(FIRST_X)],
      [endX, pavement(endX)],
      [W, pavement(W) + 10],
      [W, H],
    ],
    GROUND_FILL,
  )}
  ${poly(
    [
      [FIRST_X - 170, H],
      [FIRST_X, pavement(FIRST_X) - 1],
      [W, pavement(W) + 6],
      [W, pavement(W) + 15],
      [FIRST_X, pavement(FIRST_X) + 9],
      [FIRST_X - 140, H],
    ],
    KERB,
  )}
  ${poly(
    [
      [goalX + 73, pavement(goalX + 73) - 1],
      [goalX + 95, pavement(goalX + 95) - 1],
      [goalX + 116, pavement(goalX + 116) + 10],
      [goalX + 58, pavement(goalX + 58) + 10],
    ],
    "#ffefc6",
  )}
  ${board(goalX + HOUSE - 3)}
  ${letters}
</svg>
`;

writeFileSync("src/partials/street.html", svg.replace(/\n\s*\n/g, "\n"));

mkdirSync("public/img/types", { recursive: true });

/* One drawing per property type. The home in question is the green one. */
const TW = 640;
const TH = 400;
const GROUND = 338;

function scene(title, content) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${TW} ${TH}">
  <title>${title}</title>
  <rect width="${TW}" height="${TH}" fill="#f4f6f6"/>
  ${terrace([-10, 268, 30, 7], "#eceff0", "#e2e7e8", "#dfe4e5")}
  ${terrace([452, 250, 30, 7], "#eceff0", "#e2e7e8", "#dfe4e5")}
  <path d="M0 ${GROUND - 26}C160 ${GROUND - 44} 420 ${GROUND - 38} 640 ${GROUND - 30}V400H0z" fill="#e9eded"/>
  ${content}
  ${rect(0, GROUND, TW, TH - GROUND, GROUND_FILL)}
  ${rect(0, GROUND, TW, 9, KERB)}
</svg>
`;
}

/** A two-storey front with a bay, a door and two sashes. */
function front(x, w, wall, trim, { lit, doorRight = true }) {
  const top = GROUND - 190;
  const bayX = doorRight ? x + 16 : x + w - 76;
  const doorX = doorRight ? x + w - 46 : x + 20;
  const g = (cx, cy, k, inner) => `<g transform="translate(${cx} ${cy}) scale(${k})">${inner}</g>`;
  return [
    rect(x, top, w, 190, wall),
    rect(x, top, w, 8, INK, ' opacity="0.07"'),
    rect(x - 3, top - 3, w + 6, 6, FRAME),
    rect(x, top + 90, w, 4, trim),
    g(x + w * 0.2, top + 26, 1.25, sash(0, 0, 24, 38, lit)),
    g(x + w * 0.62, top + 26, 1.25, sash(0, 0, 24, 38, lit)),
    g(bayX, GROUND - 74, 1.35, bay(0, 0, lit)),
    g(doorX, GROUND - 62, 1.22, door(0, 0, 46, false)),
  ].join("");
}

const types = {
  "terraced-house": () => {
    const w = 150;
    const top = GROUND - 190;
    const walls = [WALLS[1], GREEN, WALLS[1]];
    const trims = [TRIM, GREEN_TRIM, TRIM];
    const xs = [95, 245, 395];
    return [
      poly(
        [
          [89, top],
          [120, top - 54],
          [520, top - 54],
          [551, top],
        ],
        SLATE,
      ),
      rect(120, top - 54, 400, 4, SLATE_EDGE),
      ...xs.map((x, i) => front(x, w, walls[i], trims[i], { lit: i === 1 })),
      ...[234, 384].map(
        (x) => rect(x + 10, top - 54, 2, 54, INK, ' opacity="0.1"') + chimney(x, top - 88),
      ),
    ].join("");
  },
  "semi-detached-house": () => {
    const top = GROUND - 190;
    return [
      tree(92, GROUND - 6, 38, "#cdd5d6", "#dbe1e2"),
      poly(
        [
          [146, top],
          [206, top - 74],
          [434, top - 74],
          [494, top],
        ],
        SLATE,
      ),
      rect(206, top - 74, 228, 4, SLATE_EDGE),
      front(152, 168, GREEN, GREEN_TRIM, { lit: true, doorRight: false }),
      front(320, 168, WALLS[1], TRIM, { lit: false }),
      chimney(309, top - 104),
      rect(318.5, top, 3, 190, INK, ' opacity="0.12"'),
      tree(560, GROUND - 4, 32, "#cdd5d6", "#dbe1e2"),
    ].join("");
  },
  "detached-house": () => {
    const top = GROUND - 190;
    return [
      tree(84, GROUND - 4, 46, "#cdd5d6", "#dbe1e2"),
      poly(
        [
          [158, top],
          [208, top - 76],
          [452, top - 76],
          [502, top],
        ],
        SLATE,
      ),
      rect(208, top - 76, 244, 4, SLATE_EDGE),
      chimney(414, top - 106),
      chimney(222, top - 106),
      rect(164, top, 332, 190, GREEN),
      rect(164, top, 332, 8, INK, ' opacity="0.07"'),
      rect(160, top - 3, 340, 6, FRAME),
      rect(164, top + 92, 332, 4, GREEN_TRIM),
      ...[196, 306, 416].map(
        (x) =>
          `<g transform="translate(${x} ${top + 28}) scale(1.25)">${sash(0, 0, 24, 38, true)}</g>`,
      ),
      `<g transform="translate(182 ${GROUND - 74}) scale(1.4)">${bay(0, 0, true)}</g>`,
      `<g transform="translate(400 ${GROUND - 74}) scale(1.4)">${bay(0, 0, true)}</g>`,
      `<g transform="translate(308 ${GROUND - 64}) scale(1.26)">${door(0, 0, 46, false)}</g>`,
      tree(566, GROUND - 4, 40, "#cdd5d6", "#dbe1e2"),
    ].join("");
  },
  flat: () => {
    const top = GROUND - 262;
    const cells = [];
    for (let floor = 0; floor < 4; floor++) {
      for (let col = 0; col < 5; col++) {
        const x = 186 + col * 56;
        const y = top + 22 + floor * 62;
        if (floor === 3 && col === 2) continue;
        const lit = floor === 1 && col >= 3;
        cells.push(
          rect(x - 3, y - 3, 42, 42, FRAME),
          rect(x, y, 36, 36, lit ? LIT : GLASS),
          rect(x, y, 36, 13, lit ? LIT_SHADE : GLASS_SHADE),
          rect(x + 17, y, 2, 36, FRAME),
        );
      }
    }
    return [
      tree(108, GROUND - 4, 44, "#cdd5d6", "#dbe1e2"),
      rect(166, top, 308, 262, WALLS[1]),
      rect(338, top + 74, 136, 62, GREEN),
      rect(160, top - 10, 320, 14, "#c3cbcd"),
      rect(166, top + 4, 308, 7, INK, ' opacity="0.07"'),
      ...[1, 2, 3].map((f) => rect(166, top + 10 + f * 62, 308, 3, TRIM)),
      ...cells,
      rect(292, GROUND - 60, 48, 60, FRAME),
      rect(297, GROUND - 53, 18, 53, DOOR),
      rect(317, GROUND - 53, 18, 53, DOOR),
      rect(284, GROUND - 68, 64, 8, SLATE),
      tree(536, GROUND - 4, 36, "#cdd5d6", "#dbe1e2"),
    ].join("");
  },
  maisonette: () => {
    const top = GROUND - 236;
    const unit = (x, lit) =>
      [
        `<g transform="translate(${x + 18} ${top + 18}) scale(1.05)">${sash(0, 0, 24, 34, lit)}</g>`,
        `<g transform="translate(${x + 60} ${top + 18}) scale(1.05)">${sash(0, 0, 24, 34, lit)}</g>`,
        `<g transform="translate(${x + 60} ${top + 74}) scale(1.05)">${sash(0, 0, 24, 30, lit)}</g>`,
        rect(x + 18, top + 72, 24, 46, FRAME),
        rect(x + 21, top + 75, 18, 43, DOOR),
        rect(x + 24, top + 79, 12, 13, lit ? LIT : "#93a0a5"),
      ].join("");
    const lower = (x) =>
      [
        `<g transform="translate(${x + 16} ${top + 140}) scale(1.05)">${sash(0, 0, 24, 34, false)}</g>`,
        `<g transform="translate(${x + 58} ${top + 140}) scale(1.05)">${sash(0, 0, 24, 34, false)}</g>`,
        `<g transform="translate(${x + 58} ${top + 190}) scale(1.05)">${sash(0, 0, 24, 30, false)}</g>`,
        rect(x + 18, GROUND - 46, 24, 46, FRAME),
        rect(x + 21, GROUND - 43, 18, 43, DOOR),
      ].join("");
    return [
      tree(96, GROUND - 4, 38, "#cdd5d6", "#dbe1e2"),
      rect(158, top, 324, 236, WALLS[1]),
      rect(158, top, 324, 118, WALLS[0]),
      rect(266, top, 108, 122, GREEN),
      rect(152, top - 10, 336, 13, SLATE),
      rect(152, top + 118, 336, 9, "#b7c0c3"),
      rect(152, top + 108, 336, 3, FRAME),
      ...Array.from({ length: 29 }, (_, k) => rect(154 + k * 11.8, top + 108, 2, 12, FRAME)),
      ...[158, 266, 374].flatMap((x, i) => [
        unit(x, i === 1),
        lower(x),
        rect(x + 107, top, 2, 236, INK, ' opacity="0.08"'),
      ]),
      tree(552, GROUND - 4, 34, "#cdd5d6", "#dbe1e2"),
    ].join("");
  },
  bungalow: () => {
    const top = GROUND - 104;
    return [
      tree(86, GROUND - 4, 44, "#cdd5d6", "#dbe1e2"),
      chimney(404, top - 112),
      poly(
        [
          [128, top + 4],
          [212, top - 88],
          [428, top - 88],
          [512, top + 4],
        ],
        SLATE,
      ),
      rect(212, top - 88, 216, 4, SLATE_EDGE),
      rect(150, top + 4, 340, 100, GREEN),
      rect(150, top + 4, 340, 7, INK, ' opacity="0.07"'),
      rect(128, top, 384, 6, FRAME),
      `<g transform="translate(178 ${top + 40}) scale(1.28)">${bay(0, 0, true)}</g>`,
      `<g transform="translate(396 ${top + 40}) scale(1.28)">${bay(0, 0, true)}</g>`,
      `<g transform="translate(306 ${GROUND - 62}) scale(1.22)">${door(0, 0, 46, false)}</g>`,
      ...[60, 84, 470 + 60, 470 + 84, 470 + 108].map((x) =>
        rect(x + 34, GROUND - 24, 5, 24, "#eef1f1"),
      ),
      tree(574, GROUND - 4, 34, "#cdd5d6", "#dbe1e2"),
    ].join("");
  },
};
/** A room rather than a street: a gas boiler over a worktop, its radiator and thermostat. */
function gasBoiler() {
  const floor = 346;
  const worktop = 262;
  const boiler = { x: 262, y: 58, w: 116, h: 156 };
  const pipes = [282, 300, 320, 340, 358];
  const fins = Array.from({ length: 7 }, (_, k) => 484 + (108 * (k + 1)) / 8 - 1.5);
  const cupboards = [186, 276, 366];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${TW} ${TH}">
  <title>A gas boiler on a kitchen wall, with a radiator and a thermostat</title>
  ${rect(0, 0, TW, TH, "#f4f6f6")}
  ${[
    // The window: a pale sky over the far terrace.
    rect(54, 74, 104, 138, FRAME),
    rect(62, 82, 88, 122, "#e3eaec"),
    `<g transform="translate(62 164) scale(0.72)">${terrace([0, 26, 24, 5], "#d3dcde", "#c3ced1", LIT)}</g>`,
    rect(62, 204, 88, 40, "#f4f6f6"),
    rect(54, 204, 104, 8, FRAME),
    rect(104, 82, 4, 122, FRAME),
    rect(62, 136, 88, 4, FRAME),
    rect(46, 212, 120, 7, FRAME),
    rect(46, 219, 120, 3, INK, ' opacity="0.07"'),
    // The flue, up from the boiler and out through the wall.
    rect(309, 0, 22, 58, "#dce1e2"),
    rect(309, 0, 6, 58, "#cbd3d5"),
    rect(304, 47, 32, 11, "#cbd3d5"),
    // The pipes, down behind the worktop.
    ...pipes.map((x) =>
      rect(x - 2.5, boiler.y + boiler.h, 5, worktop - boiler.y - boiler.h, "#bcc5c8"),
    ),
    ...pipes.map((x) => rect(x - 5, boiler.y + boiler.h, 10, 7, "#a7b1b5")),
    // The boiler.
    `<rect x="${boiler.x}" y="${boiler.y}" width="${boiler.w}" height="${boiler.h}" rx="9" fill="${GREEN}"/>`,
    `<path d="M${boiler.x + 9} ${boiler.y}a9 9 0 0 0-9 9v${boiler.h - 18}a9 9 0 0 0 9 9z" fill="${INK}" opacity="0.12"/>`,
    rect(boiler.x, boiler.y + 112, boiler.w, 3, GREEN_TRIM),
    `<rect x="${boiler.x + 40}" y="${boiler.y + 124}" width="36" height="19" rx="4" fill="${LIT}"/>`,
    `<circle cx="${boiler.x + 22}" cy="${boiler.y + 133.5}" r="7.5" fill="${TRIM}"/>`,
    `<circle cx="${boiler.x + 94}" cy="${boiler.y + 133.5}" r="7.5" fill="${TRIM}"/>`,
    rect(boiler.x + 21, boiler.y + 127, 2, 7, GREEN),
    rect(boiler.x + 93, boiler.y + 127, 2, 7, GREEN),
    // The flame on its badge.
    `<path d="M${boiler.x + 58} ${boiler.y + 36}c3 11 15 17 15 31a15 15 0 0 1-30 0c0-7 4-11 7-16 1 4 3 6 5 7 0-9 0-15 3-22z" fill="${LIT}"/>`,
    // The worktop and cupboards.
    rect(178, worktop, 284, 9, "#c3cbcd"),
    rect(186, worktop + 9, 268, floor - worktop - 9, WALLS[1]),
    rect(186, worktop + 9, 268, 5, INK, ' opacity="0.07"'),
    ...cupboards.map((x) => rect(x + 4, worktop + 19, 80, floor - worktop - 29, "#e6eaea")),
    ...cupboards.map((x) => rect(x + 34, worktop + 25, 20, 3.5, "#a7b1b5")),
    // The thermostat.
    `<circle cx="538" cy="142" r="27" fill="${FRAME}"/>`,
    `<path d="M525.3 154.7a18 18 0 1 1 25.4 0" fill="none" stroke="#dce1e2" stroke-width="5" stroke-linecap="round"/>`,
    `<path d="M525.3 154.7a18 18 0 0 1 19.6-29.3" fill="none" stroke="${GREEN}" stroke-width="5" stroke-linecap="round"/>`,
    `<circle cx="538" cy="142" r="6.5" fill="${LIT}"/>`,
  ].join("")}
  ${rect(0, floor, TW, TH - floor, GROUND_FILL)}
  ${rect(0, floor - 9, 186, 9, FRAME)}
  ${rect(454, floor - 9, TW - 454, 9, FRAME)}
  ${[
    // The radiator, on its feet, with a valve at one end.
    rect(484, 232, 108, 88, FRAME),
    ...fins.map((x) => rect(x, 242, 3, 68, "#dce1e2")),
    rect(484, 232, 108, 4, "#eef1f1"),
    rect(484, 316, 108, 4, "#cbd3d5"),
    rect(494, 320, 5, floor - 320, "#bcc5c8"),
    rect(577, 320, 5, floor - 320, "#bcc5c8"),
    rect(470, 306, 14, 5, "#bcc5c8"),
    rect(470, 306, 5, floor - 306, "#bcc5c8"),
    `<rect x="465" y="290" width="15" height="17" rx="4" fill="#a7b1b5"/>`,
  ].join("")}
  ${rect(0, floor, TW, 5, KERB)}
</svg>
`;
}

const TITLES = {
  "terraced-house": "A terrace with the middle house picked out in green",
  "semi-detached-house": "A pair of semi-detached houses, one with its lights on",
  "detached-house": "A detached house with its lights on",
  flat: "A block of flats with one flat lit",
  maisonette: "A block of maisonettes with one lit over two floors",
  bungalow: "A bungalow with its lights on",
};
for (const [name, draw] of Object.entries(types)) {
  writeFileSync(`public/img/types/${name}.svg`, scene(TITLES[name], draw()));
}
writeFileSync("public/img/types/gas-boiler.svg", gasBoiler());
console.log(`Drew the street, ${Object.keys(types).length} property types and a gas boiler`);
