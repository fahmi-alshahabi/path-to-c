import type { ComponentChildren } from "preact";
import type { Band } from "../../core/bands";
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
import { ladder } from "../ladder";

export function BandBadge({ band }: { band: Band | string }) {
  return (
    <span class="band" data-band={band}>
      <span class="visually-hidden">Band </span>
      {band}
    </span>
  );
}

/** The certificate's rating ladder, from the same shapes as the home page's (../ladder). */
export function EpcChart({ current, planned }: { current: number; planned: number | null }) {
  const { viewBox, title, bars, pointers } = ladder(current, planned);
  return (
    <svg class="ladder" viewBox={viewBox} role="img" aria-label={title}>
      {bars.map((b) => (
        <g key={b.band}>
          <polygon points={b.points} fill={b.fill} />
          <text x={11} y={b.y + 23} font-size="14" font-weight="500" fill={b.ink}>
            {b.range}
          </text>
          <text
            x={b.letterX}
            y={b.y + 25}
            font-size="21"
            font-weight="700"
            text-anchor="end"
            fill={b.ink}
          >
            {b.band}
          </text>
        </g>
      ))}
      {pointers.map((p) => (
        <g key={p.label}>
          <text
            x={p.x}
            y={18}
            text-anchor="middle"
            font-size="15"
            font-weight="500"
            fill="currentColor"
          >
            {p.label}
          </text>
          <g class={`ladder__${p.label.toLowerCase()}`}>
            <polygon points={p.points} fill={p.fill} />
            <text
              x={p.x}
              y={p.y + 24}
              font-size="19"
              font-weight="700"
              text-anchor="middle"
              fill={p.ink}
            >
              {p.value}
            </text>
          </g>
        </g>
      ))}
    </svg>
  );
}

/** A probability as a filled ring. The words beside it always say the same thing. */
export function Ring({ value }: { value: number }) {
  const percent = Math.round(value * 100);
  const tone = value >= 0.7 ? "good" : value >= 0.4 ? "fair" : "low";
  const label = percent < 1 ? "<1%" : percent > 99 ? ">99%" : `${percent}%`;
  return (
    <svg class="ring" data-tone={tone} viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <circle class="ring__track" cx="50" cy="50" r="44" />
      <circle
        class="ring__value"
        cx="50"
        cy="50"
        r="44"
        stroke-dasharray={`${(percent * 2.7646).toFixed(1)} 276.5`}
        transform="rotate(-90 50 50)"
      />
      <text x="50" y="59" text-anchor="middle">
        {label}
      </text>
    </svg>
  );
}

/** How much of the cap a plan uses, as a sentence with a bar under it. */
export function CapMeter({ counted, cap }: { counted: number; cap: number }) {
  const share = cap > 0 ? Math.min(100, (100 * counted) / cap) : 100;
  return (
    <div class="settings__cap">
      <strong>{formatGbp(counted)}</strong>{" "}
      {counted > cap ? `counts, over your ${formatGbp(cap)} cap` : `of your ${formatGbp(cap)} cap`}
      <svg
        class="cap-bar"
        viewBox="0 0 100 4"
        preserveAspectRatio="none"
        aria-hidden="true"
        focusable="false"
      >
        <rect width="100" height="4" fill="#e9edee" />
        <rect
          width={Math.max(1.5, share).toFixed(1)}
          height="4"
          fill={counted > cap ? "#c24a3d" : "#0b7350"}
        />
      </svg>
    </div>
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
    <section
      class={primary ? "route route--main" : "route"}
      id={id}
      aria-labelledby={`${id}-title`}
    >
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
    <a class="more nowrap" href={`#${target}`}>
      {text}
    </a>
  );
  if (plan.route === "works-within-cap" && plan.cheapest) {
    return (
      <div class="answer">
        <p class="answer__label">Cheapest likely route to C</p>
        <p class="answer__value">{formatRange(plan.cheapest.cost)}</p>
        <div class="answer__odds">
          <Ring value={plan.cheapest.probabilityC} />
          <p>
            {upperFirst(percentWithArticle(plan.cheapest.probabilityC))} chance that a fresh
            assessment rates the home C or above. {link("See the plan")}
          </p>
        </div>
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
      <p class="measure-card__blurb">{line.blurb}</p>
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
        <label class="toggle">
          <input
            type="checkbox"
            checked={line.status === "completed"}
            onChange={onToggleDone}
            disabled={line.uplift === null}
          />
          Already done since this EPC
        </label>
        <label class="toggle">
          <input
            type="checkbox"
            checked={line.status === "excluded"}
            onChange={onToggleExcluded}
            disabled={line.status === "completed"}
          />
          Rule this out
        </label>
        <label class="quote">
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
