/**
 * Draws the site's pictures, all from the same few shapes and the same dusk light:
 *   - src/partials/street.html: the home page's hillside terrace, one house per EPC band,
 *     climbing from G up to A in the certificate's colours. C has its lights on;
 *   - public/img/rooftops.svg: the far terraces behind each page title;
 *   - public/img/types/*.svg: one drawing per property type, for the guides.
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

const BANDS = [
  { letter: "G", wall: "#d63f4c", trim: "#f0a3a6", lit: [] },
  { letter: "F", wall: "#e3793a", trim: "#f7c79f", lit: [1] },
  { letter: "E", wall: "#f0a55c", trim: "#fbdcb8", lit: [] },
  { letter: "D", wall: "#f3cb3a", trim: "#fcebaa", lit: [0] },
  { letter: "C", wall: "#9ad750", trim: "#dcf3b8", lit: [0, 1, 2], goal: true },
  { letter: "B", wall: "#3bb469", trim: "#abe3bd", lit: [1, 2] },
  { letter: "A", wall: "#15916a", trim: "#96d6bf", lit: [0, 2] },
];

const FRAME = "#fdf7ea";
const LIT = "#ffe2a0";
const DARK_GLASS = "#1d4650";
const SLATE = "#2b4d5a";
const SLATE_EDGE = "#3d6371";
const HILL = "#07222b";
const KERB = "#3a6772";
const INK = "#0b2a34";

const n = (x) => Number(x.toFixed(1));
const rect = (x, y, w, h, fill, extra = "") =>
  `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${fill}"${extra}/>`;
const poly = (points, fill, extra = "") =>
  `<polygon points="${points.map(([x, y]) => `${n(x)},${n(y)}`).join(" ")}" fill="${fill}"${extra}/>`;

/** A two-over-two sash window with a stone sill. */
function sash(x, y, w, h, lit) {
  return [
    rect(x - 3, y - 3, w + 6, h + 6, FRAME),
    rect(x, y, w, h, lit ? LIT : DARK_GLASS),
    // The upper pane catches the sky, or the shade of a blind when lit.
    rect(x, y, w, h * 0.36, lit ? "#ffd07a" : "#2a5a66"),
    rect(x, y + h / 2 - 1.2, w, 2.4, FRAME),
    rect(x + w / 2 - 1, y, 2, h, FRAME),
    rect(x - 5, y + h + 3, w + 10, 4, FRAME),
  ].join("");
}

function chimney(x, y) {
  return [
    rect(x, y, 22, 40, "#a7644f"),
    rect(x, y, 7, 40, "#83483a"),
    rect(x - 2, y, 26, 4, "#c98a72"),
    ...[2, 9, 16].map((dx) => rect(x + dx, y - 9, 4.5, 9, "#d79a7d")),
  ].join("");
}

/** A canted bay with a lead roof, as on most Bristol terraces. */
function bay(x, y, lit) {
  const w = 44;
  const h = 50;
  const glass = lit ? LIT : DARK_GLASS;
  const shade = lit ? "#ffd07a" : "#2a5a66";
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
    rect(x, y + 38, w, h - 38, "#e6dcc6"),
  ].join("");
}

function door(x, y, h, goal) {
  const w = 22;
  const parts = [
    rect(x - 4, y - 14, w + 8, h + 14, FRAME),
    `<path d="M${n(x)} ${n(y - 3)}a${w / 2} ${w / 2} 0 0 1 ${w} 0z" fill="${goal ? LIT : "#2a5a66"}"/>`,
  ];
  if (goal) {
    // The open door: a lit hall, with the door leaf swung inwards.
    parts.push(
      rect(x, y, w, h, "#ffe9b8"),
      rect(x, y, 6, h, INK),
      rect(x + 6, y, w - 6, h * 0.2, "#ffd98f"),
    );
  } else {
    parts.push(
      rect(x, y, w, h, INK),
      rect(x + 4, y + 5, 5.5, 14, "#1d4650"),
      rect(x + 12.5, y + 5, 5.5, 14, "#1d4650"),
      `<circle cx="${n(x + w - 4)}" cy="${n(y + h * 0.56)}" r="1.6" fill="#f3cb3a"/>`,
    );
  }
  parts.push(
    rect(x - 5, y + h, w + 10, 5, "#e3d9c4"),
    rect(x - 8, y + h + 5, w + 16, 6, "#c3b9a5"),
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
    ${rect(x, eaves + 2, HOUSE, 7, INK, ' opacity="0.22"')}
    ${rect(x - 2, eaves - 1, HOUSE + 4, 4, FRAME)}
    ${rect(x, eaves + 68, HOUSE, 3, band.trim)}
    ${sash(x + 17, eaves + 20, 24, 38, isLit(0))}
    ${sash(x + 70, eaves + 20, 24, 38, isLit(1))}
    ${bay(x + 10, base - 56, isLit(2))}
    ${door(x + 73, base - 46, 46, band.goal)}
    ${rect(x + HOUSE - 2.5, eaves + 2, 2.5, FACADE, INK, ' opacity="0.18"')}
  </g>`;
}

/** The pavement's height at a given x: it slopes while the houses step. */
const slope = STEP / HOUSE;
const pavement = (x) => FIRST_BASE + 3 - (x - FIRST_X - HOUSE) * slope;

function tree(x, y, r, dark, light) {
  return `${rect(x - 2.5, y - r * 0.6, 5, r * 1.6, "#3b2d2a")}<circle cx="${n(x)}" cy="${n(y - r * 1.2)}" r="${r}" fill="${dark}"/><circle cx="${n(x + r * 0.28)}" cy="${n(y - r * 1.42)}" r="${n(r * 0.62)}" fill="${light}"/>`;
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

function lamp(x) {
  const y = pavement(x) + 10;
  return `<circle cx="${n(x)}" cy="${n(y - 96)}" r="34" fill="#ffd98f" opacity="0.13"/><circle cx="${n(x)}" cy="${n(y - 96)}" r="17" fill="#ffd98f" opacity="0.2"/>${rect(x - 1.8, y - 88, 3.6, 88, "#0a1f27")}${poly(
    [
      [x - 6, y - 90],
      [x - 8, y - 104],
      [x + 8, y - 104],
      [x + 6, y - 90],
    ],
    "#ffe9b8",
  )}${poly(
    [
      [x - 10, y - 104],
      [x, y - 112],
      [x + 10, y - 104],
    ],
    "#0a1f27",
  )}`;
}

/** The "to let" board every British landlord knows, outside the C house. */
function board(x) {
  const y = pavement(x) + 6;
  return `${rect(x, y - 106, 4, 106, "#efe8d9")}${rect(x - 48, y - 104, 48, 27, "#ffffff")}${rect(x - 48, y - 81, 48, 4, "#d63f4c")}<text x="${n(x - 24)}" y="${n(y - 87)}" text-anchor="middle" font-size="12.5" font-weight="800" fill="${INK}">TO LET</text>`;
}

const STARS = [
  [742, 40, 1.3],
  [806, 96, 1],
  [868, 28, 1.5],
  [936, 122, 1],
  [990, 58, 1.2],
  [1046, 18, 1],
  [1098, 92, 1.4],
  [1150, 38, 1],
  [1206, 14, 1.2],
  [1438, 26, 1.3],
  [1496, 74, 1],
  [1552, 34, 1.4],
];

const endX = FIRST_X + BANDS.length * HOUSE;
const houses = BANDS.map((b, i) => house(b, i)).join("\n");
const letters = BANDS.map((b, i) => {
  const cx = FIRST_X + i * HOUSE + HOUSE / 2;
  const y = pavement(cx) + 47;
  return `<text x="${n(cx)}" y="${n(y)}" text-anchor="middle" font-size="${b.goal ? 40 : 28}" font-weight="800" fill="${b.goal ? "#9ad750" : "#ffffff"}"${b.goal ? "" : ' opacity="0.72"'}>${b.letter}</text>`;
}).join("");

const goalIndex = BANDS.findIndex((b) => b.goal);
const goalX = FIRST_X + goalIndex * HOUSE;

const svg = `<svg class="street" viewBox="0 0 ${W} ${H}" role="img" aria-label="A street of seven terraced houses climbing a hill, one for each energy band from G at the bottom to A at the top. The band C house has its lights on and its door open." focusable="false">
  <defs>
    <linearGradient id="street-far" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2c6470"/><stop offset="1" stop-color="#1f4f5b"/></linearGradient>
    <linearGradient id="street-near" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#17474f"/><stop offset="1" stop-color="#0c313b"/></linearGradient>
    <radialGradient id="street-glow"><stop offset="0.3" stop-color="#ffd9a0" stop-opacity="0.5"/><stop offset="1" stop-color="#ffd9a0" stop-opacity="0"/></radialGradient>
  </defs>
  ${STARS.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#ffffff" opacity="0.55"/>`).join("")}
  <circle cx="1318" cy="128" r="210" fill="url(#street-glow)"/>
  <circle cx="1318" cy="128" r="70" fill="#ffe6c0"/>
  <path d="M0 440C160 396 330 392 520 416S860 352 1040 320s340-70 560-96V540H0z" fill="#285d69"/>
  ${terrace([56, 418, 26, 7], "#3a7480", "#214f5b", "#ffd98f")}
  ${terrace([300, 412, 26, 8], "#3a7480", "#214f5b", "#ffd98f")}
  ${terrace([560, 408, 26, 6], "#3a7480", "#214f5b", "#ffd98f")}
  <path d="M0 462C180 424 380 440 560 446S760 424 900 396V540H0z" fill="url(#street-far)"/>
  ${terrace([150, 462, 36, 5], "#2b6470", "#173f4a", "#ffe2a0")}
  ${terrace([410, 470, 36, 6], "#2b6470", "#173f4a", "#ffe2a0")}
  <path d="M0 512C190 474 420 486 600 500S780 486 900 460V540H0z" fill="url(#street-near)"/>
  ${tree(92, 506, 24, "#12403f", "#1f5f55")}${tree(362, 500, 20, "#12403f", "#1f5f55")}${tree(676, 506, 28, "#0f3a37", "#1c5a4e")}
  ${tree(endX + 26, pavement(endX) + 4, 32, "#0f3f37", "#1d6350")}
${houses}
  ${poly(
    [
      [FIRST_X - 190, H],
      [FIRST_X, pavement(FIRST_X)],
      [endX, pavement(endX)],
      [W, pavement(W) + 10],
      [W, H],
    ],
    HILL,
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
    "#ffe2a0",
  )}
  ${lamp(FIRST_X + 2.02 * HOUSE)}${lamp(FIRST_X + 6.02 * HOUSE)}
  ${board(goalX + HOUSE - 3)}
  ${letters}
</svg>
`;

writeFileSync("src/partials/street.html", svg.replace(/\n\s*\n/g, "\n"));

/* Rooftops behind the page titles: tone on tone, with a few windows lit. */
mkdirSync("public/img/types", { recursive: true });
const rooftops = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 300"><title>Terraces at dusk</title>
  <path d="M0 300C150 262 300 246 520 206S760 150 900 132V300z" fill="#123b46"/>
  ${terrace([246, 226, 34, 9], "#1a4b57", "#123b46", "#ffd98f")}
  ${terrace([600, 184, 34, 9], "#1a4b57", "#123b46", "#ffd98f")}
  <path d="M60 300C240 262 420 286 600 262S820 222 900 206V300z" fill="#0b2832"/>
  ${tree(214, 278, 22, "#0f3d3c", "#17524d")}${tree(566, 268, 26, "#0f3d3c", "#17524d")}
</svg>
`;
writeFileSync("public/img/rooftops.svg", rooftops);

/* One drawing per property type. The home in question is lit; its neighbours are in shade. */
const TW = 640;
const TH = 400;
const GROUND = 338;

function scene(title, content) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${TW} ${TH}">
  <title>${title}</title>
  <defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#17444f"/><stop offset="1" stop-color="#3d7a86"/></linearGradient></defs>
  <rect width="${TW}" height="${TH}" fill="url(#s)"/>
  <circle cx="516" cy="92" r="40" fill="#ffe6c0"/>
  <path d="M0 268C120 236 250 252 380 238S560 214 640 208V400H0z" fill="#2b626e"/>
  ${terrace([-10, 262, 30, 7], "#377280", "#235661", "#ffd98f")}
  ${terrace([452, 244, 30, 7], "#377280", "#235661", "#ffd98f")}
  <path d="M0 ${GROUND - 26}C160 ${GROUND - 44} 420 ${GROUND - 38} 640 ${GROUND - 30}V400H0z" fill="#1a4a50"/>
  ${content}
  ${rect(0, GROUND, TW, TH - GROUND, HILL)}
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
    rect(x, top, w, 8, INK, ' opacity="0.2"'),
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
    const walls = ["#7d5a52", "#e9d3a4", "#4f7276"];
    const trims = ["#a8857a", "#fbf1d8", "#7d9da0"];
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
        (x) => rect(x + 10, top - 54, 2, 54, INK, ' opacity="0.3"') + chimney(x, top - 88),
      ),
    ].join("");
  },
  "semi-detached-house": () => {
    const top = GROUND - 190;
    return [
      tree(92, GROUND - 6, 38, "#123f3c", "#1f6353"),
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
      front(152, 168, "#d58a5f", "#f6dcc3", { lit: true, doorRight: false }),
      front(320, 168, "#e9d3a4", "#fbf1d8", { lit: false }),
      poly(
        [
          [320, top - 74],
          [434, top - 74],
          [494, top],
          [488, top],
          [488, GROUND],
          [320, GROUND],
        ],
        "#0d2f3a",
        ' opacity="0.5"',
      ),
      chimney(309, top - 104),
      rect(318.5, top, 3, 190, INK, ' opacity="0.35"'),
      tree(560, GROUND - 4, 32, "#123f3c", "#1f6353"),
    ].join("");
  },
  "detached-house": () => {
    const top = GROUND - 190;
    return [
      tree(84, GROUND - 4, 46, "#123f3c", "#1f6353"),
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
      rect(164, top, 332, 190, "#e9d3a4"),
      rect(164, top, 332, 8, INK, ' opacity="0.2"'),
      rect(160, top - 3, 340, 6, FRAME),
      rect(164, top + 92, 332, 4, "#fbf1d8"),
      ...[196, 306, 416].map(
        (x) =>
          `<g transform="translate(${x} ${top + 28}) scale(1.25)">${sash(0, 0, 24, 38, true)}</g>`,
      ),
      `<g transform="translate(182 ${GROUND - 74}) scale(1.4)">${bay(0, 0, true)}</g>`,
      `<g transform="translate(400 ${GROUND - 74}) scale(1.4)">${bay(0, 0, true)}</g>`,
      `<g transform="translate(308 ${GROUND - 64}) scale(1.26)">${door(0, 0, 46, false)}</g>`,
      tree(566, GROUND - 4, 40, "#123f3c", "#1f6353"),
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
          rect(x, y, 36, 36, lit ? LIT : DARK_GLASS),
          rect(x, y, 36, 13, lit ? "#ffd07a" : "#2a5a66"),
          rect(x + 17, y, 2, 36, FRAME),
        );
      }
    }
    return [
      tree(108, GROUND - 4, 44, "#123f3c", "#1f6353"),
      rect(166, top, 308, 262, "#b96a53"),
      rect(338, top + 74, 136, 62, "#e39a7c"),
      rect(160, top - 10, 320, 14, "#efe4cc"),
      rect(166, top + 4, 308, 7, INK, ' opacity="0.2"'),
      ...[1, 2, 3].map((f) => rect(166, top + 10 + f * 62, 308, 3, "#d8937a")),
      ...cells,
      rect(292, GROUND - 60, 48, 60, FRAME),
      rect(297, GROUND - 53, 18, 53, INK),
      rect(317, GROUND - 53, 18, 53, INK),
      rect(284, GROUND - 68, 64, 8, SLATE),
      tree(536, GROUND - 4, 36, "#123f3c", "#1f6353"),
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
        rect(x + 21, top + 75, 18, 43, INK),
        rect(x + 24, top + 79, 12, 13, lit ? LIT : "#1d4650"),
      ].join("");
    const lower = (x) =>
      [
        `<g transform="translate(${x + 16} ${top + 140}) scale(1.05)">${sash(0, 0, 24, 34, false)}</g>`,
        `<g transform="translate(${x + 58} ${top + 140}) scale(1.05)">${sash(0, 0, 24, 34, false)}</g>`,
        `<g transform="translate(${x + 58} ${top + 190}) scale(1.05)">${sash(0, 0, 24, 30, false)}</g>`,
        rect(x + 18, GROUND - 46, 24, 46, FRAME),
        rect(x + 21, GROUND - 43, 18, 43, INK),
      ].join("");
    return [
      tree(96, GROUND - 4, 38, "#123f3c", "#1f6353"),
      rect(158, top, 324, 236, "#cdb98d"),
      rect(158, top, 324, 118, "#ddca9e"),
      rect(266, top, 108, 122, "#f3dfb0"),
      rect(152, top - 10, 336, 13, "#8a5a48"),
      rect(152, top + 118, 336, 9, "#8a7d62"),
      rect(152, top + 108, 336, 3, FRAME),
      ...Array.from({ length: 29 }, (_, k) => rect(154 + k * 11.8, top + 108, 2, 12, FRAME)),
      ...[158, 266, 374].flatMap((x, i) => [
        unit(x, i === 1),
        lower(x),
        rect(x + 107, top, 2, 236, INK, ' opacity="0.16"'),
      ]),
      tree(552, GROUND - 4, 34, "#123f3c", "#1f6353"),
    ].join("");
  },
  bungalow: () => {
    const top = GROUND - 104;
    return [
      tree(86, GROUND - 4, 44, "#123f3c", "#1f6353"),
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
      rect(150, top + 4, 340, 100, "#ece2cd"),
      rect(150, top + 4, 340, 7, INK, ' opacity="0.2"'),
      rect(128, top, 384, 6, FRAME),
      `<g transform="translate(178 ${top + 40}) scale(1.28)">${bay(0, 0, true)}</g>`,
      `<g transform="translate(396 ${top + 40}) scale(1.28)">${bay(0, 0, true)}</g>`,
      `<g transform="translate(306 ${GROUND - 62}) scale(1.22)">${door(0, 0, 46, false)}</g>`,
      ...[60, 84, 470 + 60, 470 + 84, 470 + 108].map((x) =>
        rect(x + 34, GROUND - 24, 5, 24, "#e6dcc6"),
      ),
      tree(574, GROUND - 4, 34, "#123f3c", "#1f6353"),
    ].join("");
  },
};
const TITLES = {
  "terraced-house": "A mid-terrace house at dusk with its lights on",
  "semi-detached-house": "A pair of semi-detached houses, one with its lights on",
  "detached-house": "A detached house at dusk with its lights on",
  flat: "A block of flats with one flat lit",
  maisonette: "A block of maisonettes with one lit over two floors",
  bungalow: "A bungalow at dusk with its lights on",
};
for (const [name, draw] of Object.entries(types)) {
  writeFileSync(`public/img/types/${name}.svg`, scene(TITLES[name], draw()));
}
console.log(`Drew the street, the rooftops and ${Object.keys(types).length} property types`);
