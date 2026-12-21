import type { ComponentChildren } from "preact";
import { BAND_FLOOR, BANDS, type Band, sapToBand } from "../../core/bands";
import { formatGbp, formatRange } from "../../core/money";
import {
  CAP_FIT_TEXT,
  capFit,
  type ExemptionHint,
  type MeasureLine,
  type PlanOptionView,
  type PlanResult,
} from "../../core/plan";
import type { Deadline } from "../../core/rules";
import { formatDate, formatPercent, percentWithArticle, plural, upperFirst } from "../format";

export function BandBadge({ band, large = false }: { band: Band | string; large?: boolean }) {
  return (
    <span class={large ? "band band--lg" : "band"} data-band={band}>
      <span class="visually-hidden">Band </span>
      {band}
    </span>
  );
}

const BAND_RANGES: Record<Band, string> = {
  A: "92+",
  B: "81–91",
  C: "69–80",
  D: "55–68",
  E: "39–54",
  F: "21–38",
  G: "1–20",
};

const BAND_FILL: Record<Band, string> = {
  A: "#008054",
  B: "#19b459",
  C: "#8dce46",
  D: "#ffd500",
  E: "#fcaa65",
  F: "#ef8023",
  G: "#e9153b",
};

const LIGHT_TEXT = new Set<Band>(["A", "G"]);

/** EPC-style rating chart as SVG (attributes only, so it works under a strict CSP). */
export function EpcChart({ current, planned }: { current: number; planned: number | null }) {
  const rowH = 30;
  const gap = 4;
  const top = 22;
  const markers: Array<{ label: string; sap: number; x: number }> = [
    { label: "Now", sap: current, x: 296 },
  ];
  if (planned !== null) markers.push({ label: "Plan", sap: planned, x: 362 });
  const rowOf = (sap: number) => BANDS.indexOf(sapToBand(sap));
  const title =
    planned === null
      ? `Energy rating ${Math.round(current)}, band ${sapToBand(current)}`
      : `Energy rating now ${Math.round(current)} (band ${sapToBand(current)}); plan estimate ${Math.round(planned)} (band ${sapToBand(planned)})`;
  return (
    <svg
      class="epc-chart"
      viewBox={`0 0 422 ${top + BANDS.length * (rowH + gap)}`}
      role="img"
      aria-label={title}
    >
      {markers.map((m) => (
        <text
          key={m.label}
          x={m.x + 33}
          y={14}
          text-anchor="middle"
          font-size="12"
          font-weight="700"
          fill="#3d4943"
        >
          {m.label}
        </text>
      ))}
      {BANDS.map((band, i) => {
        const y = top + i * (rowH + gap);
        const width = 100 + i * 30;
        const fill = BAND_FILL[band];
        const ink = LIGHT_TEXT.has(band) ? "#ffffff" : "#111111";
        return (
          <g key={band}>
            <rect x={0} y={y} width={width} height={rowH} rx={4} fill={fill} />
            <text x={8} y={y + 20} font-size="12" fill={ink}>
              {BAND_RANGES[band]}
            </text>
            <text
              x={width - 10}
              y={y + 21}
              font-size="17"
              font-weight="800"
              text-anchor="end"
              fill={ink}
            >
              {band}
            </text>
          </g>
        );
      })}
      {markers.map((m) => {
        const band = sapToBand(m.sap);
        const y = top + rowOf(m.sap) * (rowH + gap);
        const ink = LIGHT_TEXT.has(band) ? "#ffffff" : "#111111";
        return (
          <g key={`${m.label}-marker`}>
            <polygon
              points={`${m.x},${y + rowH / 2} ${m.x + 12},${y} ${m.x + 60},${y} ${m.x + 60},${y + rowH} ${m.x + 12},${y + rowH}`}
              fill={BAND_FILL[band]}
              stroke="#17201b"
              stroke-width="1"
            />
            <text
              x={m.x + 36}
              y={y + 21}
              font-size="15"
              font-weight="800"
              text-anchor="middle"
              fill={ink}
            >
              {Math.round(m.sap)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function Deadlines({ deadlines }: { deadlines: Deadline[] }) {
  return (
    <ul class="deadlines">
      {deadlines.map((d) => (
        <li class="deadline" key={d.date + d.label}>
          <span class="deadline__date">{formatDate(d.date)}</span>
          <span>
            {d.label}
            <span class="deadline__days">
              {" "}
              ·{" "}
              {d.daysLeft >= 0
                ? `${plural(d.daysLeft, "day", "days")} away`
                : `${plural(-d.daysLeft, "day", "days")} ago`}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}

function Stat({ label, value, sub }: { label: string; value: ComponentChildren; sub?: string }) {
  return (
    <div class="stat">
      <div class="stat__label">{label}</div>
      <div class="stat__value">{value}</div>
      {sub ? <div class="stat__sub">{sub}</div> : null}
    </div>
  );
}

export function PlanCard({
  plan,
  option,
  title,
  intro,
  id,
  primary = false,
}: {
  plan: PlanResult;
  option: PlanOptionView;
  title: string;
  intro: string;
  id: string;
  primary?: boolean;
}) {
  const lines = option.measureIds
    .map((id) => plan.measures.find((m) => m.id === id))
    .filter((m): m is MeasureLine => m !== undefined);
  const todo = lines.filter((m) => m.status !== "completed");
  const done = lines.filter((m) => m.status === "completed");
  const capNote =
    option.capCounted.mid < option.cost.mid
      ? `${formatGbp(option.capCounted.mid)} counts towards your cap`
      : "All of it counts towards your cap";
  return (
    <section class={primary ? "card card--brand" : "card"} id={id} aria-labelledby={`${id}-title`}>
      <div class="card__title">
        <h2 id={`${id}-title`}>{title}</h2>
        <span class={primary ? "pill pill--brand" : "pill"}>
          {formatPercent(option.probabilityC)} chance of C
        </span>
      </div>
      <p class="muted">{intro}</p>
      <div class="plan-summary">
        <Stat
          label="Estimated cost"
          value={formatRange({ low: option.cost.low, high: option.cost.high })}
          sub={capNote}
        />
        <Stat
          label="Expected rating"
          value={
            <span class="row">
              {Math.round(option.expectedSap)} <BandBadge band={option.bandExpected} />
            </span>
          }
          sub={`From ${Math.round(plan.snapshot.sapCurrent)} today`}
        />
        <Stat
          label="Your cap left"
          value={formatGbp(plan.cap.remaining)}
          sub={CAP_FIT_TEXT[capFit(option.capCounted, plan.cap.remaining)]}
        />
      </div>
      {done.length > 0 ? (
        <p class="small">
          Already done: {done.map((m) => m.title).join(", ")}. A new EPC will record this work.
        </p>
      ) : null}
      <ul class="measure-list">
        {todo.map((m) => (
          <li class="measure-row" key={m.id}>
            <div>
              <div class="measure-row__title">{m.title}</div>
              <div class="measure-row__sub">
                {m.countsTowardCap ? "Counts towards the cap" : "Doesn't count towards the cap"}
                {m.costSource === "quote" ? " · your quote" : ""}
              </div>
            </div>
            <span class="pill pill--ok">+{m.uplift ?? 0} pts</span>
            <span class="nowrap">{formatRange(m.cost)}</span>
          </li>
        ))}
        {plan.fixedCosts.map((f) => (
          <li class="measure-row measure-row--fixed" key={f.label}>
            <div>
              <div class="measure-row__title">{f.label}</div>
              <div class="measure-row__sub">Needed to lock in the new rating</div>
            </div>
            <span />
            <span class="nowrap">{formatRange({ low: f.low, high: f.high })}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The answer in two lines near the top of the page, linking down to the full plan. */
export function PlanGlance({ plan }: { plan: PlanResult }) {
  const target = plan.cheapest
    ? "route-cheapest"
    : plan.bestWithinCap
      ? "route-cap"
      : "route-unreachable";
  let headline: ComponentChildren;
  let detail: string;
  let linkText = "See your options";
  if (plan.route === "works-within-cap" && plan.cheapest) {
    // The range stays on one line: "£3,510–" and "£5,120" apart read as two numbers.
    headline = (
      <>
        Cheapest likely route to C: <span class="nowrap">{formatRange(plan.cheapest.cost)}</span>
      </>
    );
    detail = `${upperFirst(percentWithArticle(plan.cheapest.probabilityC))} chance that a fresh assessment rates the home C or above.`;
    linkText = "See the plan";
  } else if (plan.route === "works-exceed-cap" && plan.cheapest) {
    headline =
      plan.cap.remaining > 0
        ? `Reaching C likely costs more than your ${formatGbp(plan.cap.remaining)} cap`
        : "You've already spent the full cap";
    detail = `The cheapest likely route is ${formatRange(plan.cheapest.cost)}. You're not required to spend more than the cap.`;
  } else if (plan.route === "unreachable") {
    headline = "Reaching C looks unlikely with the measures on this EPC";
    detail = "Doing what you can within the cap, and the exemptions, are your options.";
  } else {
    return null;
  }
  return (
    <div class="notice">
      <strong>{headline}</strong>
      {detail}{" "}
      <a class="nowrap" href={`#${target}`}>
        {linkText}
        <span aria-hidden="true"> ↓</span>
      </a>
    </div>
  );
}

export function MeasureCard({
  line,
  inPlan,
  onToggleDone,
  onToggleExcluded,
  onQuote,
  quote,
}: {
  line: MeasureLine;
  inPlan: boolean;
  onToggleDone: () => void;
  onToggleExcluded: () => void;
  onQuote: (value: number | null) => void;
  quote: number | null;
}) {
  const id = `m-${line.sequence}`;
  return (
    <li class="measure-card" data-status={line.status} id={id}>
      <div class="measure-card__head">
        <div>
          <h3 class="mt-0">
            {line.sequence}. {line.title}
          </h3>
          <p class="small muted">{line.blurb}</p>
        </div>
        <div class="measure-card__numbers">
          <span>
            <strong>{line.uplift === null ? "n/a" : `+${line.uplift}`}</strong> pts
          </span>
          <span>
            <strong>{formatRange(line.cost)}</strong>
          </span>
          <span class="muted">
            {line.pointsPerThousand === null
              ? "–"
              : `${line.pointsPerThousand.toFixed(1)} pts / £1k`}
          </span>
        </div>
      </div>
      <div class="pills">
        {inPlan ? <span class="pill pill--brand">In cheapest plan</span> : null}
        {line.status === "completed" ? <span class="pill pill--ok">Done</span> : null}
        {line.status === "excluded" ? <span class="pill">Ruled out</span> : null}
        <span class={line.countsTowardCap ? "pill" : "pill pill--warn"}>
          {line.countsTowardCap ? "Counts towards cap" : "Not counted towards cap"}
        </span>
        <span class="pill">
          {line.costSource === "certificate"
            ? "Cost from your EPC"
            : line.costSource === "quote"
              ? "Your quote"
              : "Typical cost"}
        </span>
        <span class="pill">{line.disruption} disruption</span>
        {line.consents.length > 0 ? (
          <span class="pill">May need {line.consents.join(" / ")} consent</span>
        ) : null}
      </div>
      {line.notes.length > 0 ? (
        <ul class="small muted mt-1">
          {line.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      ) : null}
      <div class="measure-card__controls">
        <label class="check">
          <input
            type="checkbox"
            checked={line.status === "completed"}
            onChange={onToggleDone}
            disabled={line.uplift === null}
          />
          Already done since this EPC
        </label>
        <label class="check">
          <input
            type="checkbox"
            checked={line.status === "excluded"}
            onChange={onToggleExcluded}
            disabled={line.status === "completed"}
          />
          Rule this out
        </label>
        <label class="quote-field">
          My quote £
          <input
            type="number"
            min={0}
            step={10}
            inputMode="numeric"
            value={quote ?? ""}
            aria-label={`Your quote for ${line.title}, in pounds`}
            onChange={(e) => {
              const raw = (e.currentTarget as HTMLInputElement).value;
              const n = Number(raw);
              onQuote(raw === "" || !Number.isFinite(n) || n < 0 ? null : Math.round(n));
            }}
          />
        </label>
      </div>
    </li>
  );
}

export function ExemptionList({ hints }: { hints: ExemptionHint[] }) {
  if (hints.length === 0) return null;
  return (
    <section class="card card--flat">
      <h2>Exemptions to know about</h2>
      <ul class="plain-list stack mt-1">
        {hints.map((h) => (
          <li key={h.exemption.id} class="notice notice--accent">
            <strong>
              {h.exemption.name} <span class="pill">valid {h.exemption.validFor}</span>
            </strong>
            {h.reason} <span class="muted">{h.exemption.when}</span>
          </li>
        ))}
      </ul>
      <p class="small muted mt-2">
        Exemptions are registered on the government's PRS Exemptions Register. Details will be
        confirmed when the regulations are laid.{" "}
        <a href="/rules/#exemptions">How exemptions work</a>.
      </p>
    </section>
  );
}

export function minPointsLabel(sap: number): string {
  const points = BAND_FLOOR.C - Math.round(sap);
  return points > 0 ? `${points} points short of C` : "at C or above";
}
