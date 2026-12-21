import type { ComponentChildren } from "preact";
import { BANDS, type Band, sapToBand } from "../../core/bands";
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

export function BandBadge({ band }: { band: Band | string }) {
  return (
    <span class="band" data-band={band}>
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

/** The certificate's rating chart as SVG (attributes only, so it works under a strict CSP). */
export function EpcChart({ current, planned }: { current: number; planned: number | null }) {
  const rowH = 36;
  const gap = 5;
  const top = 30;
  const pointerW = 66;
  const markers: Array<{ label: string; sap: number; x: number }> = [
    { label: "Now", sap: current, x: 316 },
  ];
  if (planned !== null) markers.push({ label: "Plan", sap: planned, x: 394 });
  const rowOf = (sap: number) => BANDS.indexOf(sapToBand(sap));
  const title =
    planned === null
      ? `Energy rating ${Math.round(current)}, band ${sapToBand(current)}`
      : `Energy rating now ${Math.round(current)} (band ${sapToBand(current)}); plan estimate ${Math.round(planned)} (band ${sapToBand(planned)})`;
  return (
    <svg
      class="epc-chart"
      viewBox={`0 0 460 ${top + BANDS.length * (rowH + gap)}`}
      role="img"
      aria-label={title}
    >
      {BANDS.map((band, i) => {
        const y = top + i * (rowH + gap);
        const width = 122 + i * 28;
        const ink = LIGHT_TEXT.has(band) ? "#ffffff" : "#111111";
        return (
          <g key={band}>
            <polygon
              points={`0,${y} ${width - 14},${y} ${width},${y + rowH / 2} ${width - 14},${y + rowH} 0,${y + rowH}`}
              fill={BAND_FILL[band]}
            />
            <text x={10} y={y + 24} font-size="15" font-weight="500" fill={ink}>
              {BAND_RANGES[band]}
            </text>
            <text
              x={width - 20}
              y={y + 26}
              font-size="22"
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
          <g key={m.label}>
            <text
              x={m.x + pointerW / 2 + 5}
              y={16}
              text-anchor="middle"
              font-size="16"
              font-weight="600"
              fill="currentColor"
            >
              {m.label}
            </text>
            <polygon
              points={`${m.x},${y + rowH / 2} ${m.x + 14},${y} ${m.x + pointerW},${y} ${m.x + pointerW},${y + rowH} ${m.x + 14},${y + rowH}`}
              fill={BAND_FILL[band]}
            />
            <text
              x={m.x + pointerW / 2 + 5}
              y={y + 26}
              font-size="21"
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
          {d.label},{" "}
          <span class="deadline__days">
            {d.daysLeft >= 0
              ? `${plural(d.daysLeft, "day", "days")} away`
              : `${plural(-d.daysLeft, "day", "days")} ago`}
          </span>
        </li>
      ))}
    </ul>
  );
}

const pointsAdded = (uplift: number) => `+${plural(uplift, "point", "points")}`;

function Figure({
  label,
  value,
  note,
}: {
  label: string;
  value: ComponentChildren;
  note?: string;
}) {
  return (
    <div>
      <dt class="figure__label">{label}</dt>
      <dd class="figure__value">{value}</dd>
      {note ? <dd class="figure__note">{note}</dd> : null}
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
    <section class="route" id={id} aria-labelledby={`${id}-title`}>
      <div class="route__head">
        <h2 id={`${id}-title`}>{title}</h2>
        <span class={primary ? "tag tag--go" : "tag"}>
          {formatPercent(option.probabilityC)} chance of C
        </span>
      </div>
      <p class="route__intro">{intro}</p>
      <dl class="figures">
        <Figure
          label="Estimated cost"
          value={formatRange({ low: option.cost.low, high: option.cost.high })}
          note={capNote}
        />
        <Figure
          label="Expected rating"
          value={
            <>
              {Math.round(option.expectedSap)} <BandBadge band={option.bandExpected} />
            </>
          }
          note={`From ${Math.round(plan.snapshot.sapCurrent)} today`}
        />
        <Figure
          label="Your cap left"
          value={formatGbp(plan.cap.remaining)}
          note={CAP_FIT_TEXT[capFit(option.capCounted, plan.cap.remaining)]}
        />
      </dl>
      {done.length > 0 ? (
        <p class="small">
          Already done: {done.map((m) => m.title).join(", ")}. A new EPC will record this work.
        </p>
      ) : null}
      <ul class="ledger">
        {todo.map((m) => (
          <li key={m.id}>
            <div>
              <div class="ledger__name">{m.title}</div>
              <div class="ledger__sub">
                {m.countsTowardCap ? "Counts towards the cap" : "Doesn't count towards the cap"}
                {m.costSource === "quote" ? " · your quote" : ""}
              </div>
            </div>
            <span class="ledger__points">{pointsAdded(m.uplift ?? 0)}</span>
            <span class="ledger__cost">{formatRange(m.cost)}</span>
          </li>
        ))}
        {plan.fixedCosts.map((f) => (
          <li key={f.label}>
            <div>
              <div class="ledger__name">{f.label}</div>
              <div class="ledger__sub">Needed to lock in the new rating</div>
            </div>
            <span />
            <span class="ledger__cost">{formatRange({ low: f.low, high: f.high })}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The answer, large, at the top of the page, linking down to the full plan. */
export function PlanAnswer({ plan }: { plan: PlanResult }) {
  const target = plan.cheapest ? "route-cheapest" : "route-cap";
  const link = (text: string) => (
    <a class="nowrap" href={`#${target}`}>
      {text}
      <span aria-hidden="true"> ↓</span>
    </a>
  );
  if (plan.route === "works-within-cap" && plan.cheapest) {
    return (
      <div class="answer">
        <p class="answer__label">Cheapest likely route to C</p>
        <p class="answer__value">{formatRange(plan.cheapest.cost)}</p>
        <p class="answer__detail">
          {upperFirst(percentWithArticle(plan.cheapest.probabilityC))} chance that a fresh
          assessment rates the home C or above. {link("See the plan")}
        </p>
      </div>
    );
  }
  let value: string;
  let detail: ComponentChildren;
  let good = false;
  if (plan.route === "works-exceed-cap" && plan.cheapest) {
    value =
      plan.cap.remaining > 0
        ? `Reaching C likely costs more than your ${formatGbp(plan.cap.remaining)} cap`
        : "You've already spent the full cap";
    detail = (
      <>
        The cheapest likely route is {formatRange(plan.cheapest.cost)}. You're not required to spend
        more than the cap. {link("See your options")}
      </>
    );
  } else if (plan.route === "unreachable") {
    value = "Reaching C looks unlikely with the measures on this EPC";
    detail = (
      <>
        Doing what you can within the cap, and the exemptions, are your options.{" "}
        {plan.bestWithinCap ? link("See your options") : null}
      </>
    );
  } else if (plan.route === "already-compliant") {
    good = true;
    value = "No works needed to reach C";
    detail =
      "This EPC already shows band C or above. Keep it valid: if it expires before 30 September 2029, commission a new one before then so the property stays covered.";
  } else {
    value = "Your EPC has no usable recommendations";
    detail =
      "Commission a new EPC from an accredited assessor to see which measures apply to this home.";
  }
  return (
    <div class="answer">
      <p class={good ? "answer__value answer__value--good" : "answer__value answer__value--text"}>
        {value}
      </p>
      <p class="answer__detail">{detail}</p>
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
  const facts = [
    line.countsTowardCap ? "Counts towards the cap" : null,
    line.costSource === "quote" ? "Your quote" : null,
    line.costSource === "estimate" ? "Typical cost, as your EPC gives none" : null,
    `${upperFirst(line.disruption)} disruption`,
    line.consents.length > 0 ? `May need ${line.consents.join(" / ")} consent` : null,
    line.pointsPerThousand === null
      ? null
      : `${line.pointsPerThousand.toFixed(1)} points per £1,000`,
  ].filter((fact): fact is string => fact !== null);
  return (
    <li class="measure-card" data-status={line.status} id={id}>
      <div class="measure-card__head">
        <div class="measure-card__title">
          <h3>{line.title}</h3>
          {inPlan ? <span class="tag tag--go">In cheapest plan</span> : null}
          {line.status === "completed" ? <span class="tag">Done</span> : null}
          {line.status === "excluded" ? <span class="tag">Ruled out</span> : null}
        </div>
        <div class="measure-card__numbers">
          <span class="ledger__points">
            {line.uplift === null ? "No points given" : pointsAdded(line.uplift)}
          </span>
          <span class="ledger__cost">{formatRange(line.cost)}</span>
        </div>
      </div>
      <p>{line.blurb}</p>
      <p class="measure-card__facts">
        {line.countsTowardCap ? null : (
          <>
            <strong>Doesn't count towards the cap</strong> ·{" "}
          </>
        )}
        {facts.join(" · ")}
      </p>
      {line.notes.length > 0 ? (
        <ul class="measure-card__notes">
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
    <section aria-labelledby="exemptions-title">
      <h2 id="exemptions-title">Exemptions to know about</h2>
      <ul class="plain-list exemptions">
        {hints.map((h) => (
          <li key={h.exemption.id}>
            <strong>
              {h.exemption.name} <span class="tag">Valid {h.exemption.validFor}</span>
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
