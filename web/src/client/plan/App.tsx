import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { normaliseCertificate, type PropertySnapshot } from "../../core/epc";
import { formatGbp, formatRange } from "../../core/money";
import { buildPlan, type PlanResult, UNCERTAINTY } from "../../core/plan";
import { RULES } from "../../core/rules";
import { ApiError, fetchCertificate } from "../api";
import { formatDate, percentWithArticle, todayIso } from "../format";
import {
  CapMeter,
  Deadlines,
  EpcChart,
  ExemptionList,
  MeasureCard,
  PlanAnswer,
  PlanCard,
  Ring,
} from "./components";
import exampleTerrace from "./example-terrace.json";
import { Feedback } from "./Feedback";
import { type PlanState, parseState, serialiseState } from "./urlState";

type Load =
  | { kind: "loading" }
  | { kind: "empty" }
  | { kind: "error"; message: string; code: string }
  | { kind: "ready"; snapshot: PropertySnapshot; example: boolean };

const EXAMPLES: Record<string, unknown> = { terrace: exampleTerrace };

function toggle(list: number[], value: number): number[] {
  return list.includes(value)
    ? list.filter((v) => v !== value)
    : [...list, value].sort((a, b) => a - b);
}

export function App() {
  const [state, setState] = useState<PlanState>(() => parseState(window.location.search));
  const [load, setLoad] = useState<Load>({ kind: "loading" });
  const headingRef = useRef<HTMLHeadingElement>(null);
  const today = todayIso();

  useEffect(() => {
    const example = state.example ? EXAMPLES[state.example] : undefined;
    if (example) {
      setLoad({ kind: "ready", snapshot: normaliseCertificate(example), example: true });
      return;
    }
    if (!state.cert) {
      setLoad({ kind: "empty" });
      return;
    }
    const controller = new AbortController();
    setLoad({ kind: "loading" });
    fetchCertificate(state.cert, controller.signal)
      .then((snapshot) => setLoad({ kind: "ready", snapshot, example: false }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        if (error instanceof ApiError) {
          setLoad({ kind: "error", message: error.message, code: error.code });
        } else {
          setLoad({
            kind: "error",
            message: "Something went wrong loading this certificate.",
            code: "unknown",
          });
        }
      });
    return () => controller.abort();
  }, [state.cert, state.example]);

  useEffect(() => {
    const query = serialiseState(state);
    window.history.replaceState(null, "", `${window.location.pathname}${query ? `?${query}` : ""}`);
  }, [state]);

  const plan: PlanResult | null = useMemo(() => {
    if (load.kind !== "ready") return null;
    return buildPlan(load.snapshot, {
      today,
      propertyValueGbp: state.propertyValue,
      spentSinceOct2025Gbp: state.spent,
      completedSequences: state.completed,
      excludedSequences: state.excluded,
      costOverrides: state.quotes,
      confidence: state.confidence,
      useBoilerUpgradeScheme: state.useBus,
    });
  }, [load, state, today]);

  useEffect(() => {
    if (load.kind === "ready") {
      document.title = `Plan for ${load.snapshot.address ?? "your property"} | Path to C`;
      headingRef.current?.focus();
    }
  }, [load]);

  if (load.kind === "loading") {
    return (
      <section class="plan-top" aria-busy="true">
        <div class="container message">
          <p class="lead">Fetching the certificate from the EPC register…</p>
        </div>
      </section>
    );
  }

  if (load.kind === "empty") {
    return (
      <div class="container message stack">
        <h1>No property chosen yet</h1>
        <p class="lead">
          <a href="/">Search by postcode</a> to find your EPC, or{" "}
          <a href="/plan/?example=terrace">see an example plan</a>.
        </p>
      </div>
    );
  }

  if (load.kind === "error") {
    return (
      <div class="container message stack">
        <h1>We couldn't load this certificate</h1>
        <div class="notice notice--danger" role="alert">
          <strong>
            {load.code === "not_configured" ? "Live lookup isn't switched on yet." : load.message}
          </strong>
          {load.code === "not_found"
            ? "The certificate number may be wrong, or the EPC may have been withdrawn."
            : "Please try again in a moment."}
        </div>
        <p>
          <a href="/">Search again</a> or <a href="/plan/?example=terrace">see an example plan</a>.
        </p>
      </div>
    );
  }

  if (!plan) return null;
  const { snapshot, compliance } = plan;
  const headlineOption = plan.cheapest ?? plan.bestWithinCap;
  const cheapestIds = new Set(plan.cheapest?.measureIds ?? []);
  const hasHeatPump = plan.measures.some((m) => m.measureId === "heat_pump");
  const statusClass = compliance.urgent ? "status status--urgent" : "status";

  const update = (patch: Partial<PlanState>) => setState((s) => ({ ...s, ...patch }));

  return (
    <>
      <section class="plan-top" aria-labelledby="plan-address">
        <div class="container">
          {load.example ? (
            <p class="plan-top__note no-print">
              <strong>An example plan for a fictitious house.</strong> Tick measures as done, rule
              some out or add quotes to see it change. <a href="/">Find your own EPC</a>.
            </p>
          ) : null}
          <h1 id="plan-address" tabIndex={-1} ref={headingRef}>
            {snapshot.address ?? "Your property"}
          </h1>
          <ul class="meta-list">
            <li>
              Rating {Math.round(snapshot.sapCurrent)} (band {snapshot.bandCurrent})
            </li>
            {snapshot.dwellingType ? <li>{snapshot.dwellingType}</li> : null}
            {snapshot.floorAreaM2 ? <li>{Math.round(snapshot.floorAreaM2)} m²</li> : null}
            <li>EPC lodged {formatDate(snapshot.lodgedOn)}</li>
            {compliance.epcExpiresOn ? (
              <li>
                {compliance.epcExpiresOn < today ? "Expired" : "Expires"}{" "}
                {formatDate(compliance.epcExpiresOn)}
              </li>
            ) : null}
          </ul>
          <div class="overview">
            <div>
              <PlanAnswer plan={plan} />
              <p class={statusClass}>
                <strong>{compliance.headline}</strong>
                {compliance.detail}
              </p>
            </div>
            <div class="overview__ladder">
              <EpcChart
                current={snapshot.sapCurrent}
                planned={headlineOption?.expectedSap ?? null}
              />
            </div>
            <Deadlines deadlines={compliance.deadlines} />
          </div>
          {snapshot.certificateNumber && !load.example ? (
            <p class="plan-top__source">
              From certificate {snapshot.certificateNumber} on the official register.{" "}
              <a
                href={`https://find-energy-certificate.service.gov.uk/energy-certificate/${snapshot.certificateNumber}`}
                rel="noopener"
              >
                Check it on GOV.UK
              </a>
              . Address © Ordnance Survey and Royal Mail.{" "}
              <a href="/data-licence/">Copyright notice</a>.
            </p>
          ) : null}
        </div>
      </section>

      <div class="container plan-body">
        {plan.warnings.map((w) => (
          <div class="notice notice--warn" key={w}>
            {w}
          </div>
        ))}

        {headlineOption ? (
          <div class="routes">
            {plan.cheapest ? (
              <PlanCard
                plan={plan}
                option={plan.cheapest}
                id="route-cheapest"
                primary
                title={
                  plan.cheapest.withinCap
                    ? "Your cheapest likely route to C"
                    : "Cheapest likely route to C (over your cap)"
                }
                intro={`The lowest-cost combination of your EPC's measures with at least ${percentWithArticle(plan.confidence)} chance that a fresh assessment rates the home C or above. We checked ${plan.evaluatedPlans.toLocaleString("en-GB")} combinations.`}
              />
            ) : null}

            {plan.bestWithinCap ? (
              <PlanCard
                plan={plan}
                option={plan.bestWithinCap}
                id="route-cap"
                title="Best you can do within your cap"
                intro={`Reaching C looks likely to cost more than your remaining cap of ${formatGbp(plan.cap.remaining)}. You're not required to spend more than the cap: do the measures below, keep the invoices, and register a cost cap exemption if the home is still below C.`}
              />
            ) : null}

            {plan.safer ? (
              <PlanCard
                plan={plan}
                option={plan.safer}
                id="route-safer"
                title="A safer route"
                intro="Costs a bit more but leaves a bigger margin above the line, in case a new assessment scores the home lower than expected."
              />
            ) : null}
          </div>
        ) : null}

        {plan.route === "unreachable" ? (
          <div class="notice notice--danger" id="route-unreachable">
            <strong>Reaching C looks unlikely with the measures on this EPC.</strong>
            The best combination has {percentWithArticle(plan.maxProbability)} chance. A new EPC may
            recommend different measures, and the exemptions below may apply.
          </div>
        ) : null}

        {plan.measures.length > 0 ? (
          <div class="workbench">
            <section class="settings no-print" aria-labelledby="settings-title">
              <h2 id="settings-title">Your plan</h2>
              {headlineOption ? (
                <div class="settings__result" aria-live="polite">
                  <div class="settings__total">
                    <Ring value={headlineOption.probabilityC} />
                    <p>
                      <strong>{formatRange(headlineOption.cost)}</strong>
                      {percentWithArticle(headlineOption.probabilityC)} chance of C
                    </p>
                  </div>
                  <CapMeter counted={headlineOption.capCounted.mid} cap={plan.cap.remaining} />
                </div>
              ) : null}
              <div class="field">
                <label class="label" for="value">
                  Property value (£)
                </label>
                <input
                  class="input"
                  id="value"
                  type="number"
                  min={0}
                  step={1000}
                  inputMode="numeric"
                  value={state.propertyValue ?? ""}
                  onChange={(e) => {
                    const n = Number((e.currentTarget as HTMLInputElement).value);
                    update({ propertyValue: Number.isFinite(n) && n > 0 ? Math.round(n) : null });
                  }}
                />
                <span class="hint">
                  Only matters if it's under £100,000, which lowers your cap.
                </span>
              </div>
              <div class="field">
                <label class="label" for="spent">
                  Spent since 1 Oct 2025 (£)
                </label>
                <input
                  class="input"
                  id="spent"
                  type="number"
                  min={0}
                  step={50}
                  inputMode="numeric"
                  value={state.spent || ""}
                  onChange={(e) => {
                    const n = Number((e.currentTarget as HTMLInputElement).value);
                    update({ spent: Number.isFinite(n) && n > 0 ? Math.round(n) : 0 });
                  }}
                />
                <span class="hint">On relevant measures. It counts towards your cap.</span>
              </div>
              <div class="field">
                <label class="label" for="confidence">
                  How sure do you want to be?
                </label>
                <select
                  class="input"
                  id="confidence"
                  value={String(state.confidence)}
                  onChange={(e) =>
                    update({ confidence: Number((e.currentTarget as HTMLSelectElement).value) })
                  }
                >
                  <option value="0.7">70%</option>
                  <option value="0.8">80% (recommended)</option>
                  <option value="0.9">90%</option>
                  <option value="0.95">95%</option>
                </select>
                <span class="hint">
                  The chance of reaching C your plan must have. Higher costs more.
                </span>
              </div>
              {hasHeatPump ? (
                <label class="toggle">
                  <input
                    type="checkbox"
                    checked={state.useBus}
                    onChange={() => update({ useBus: !state.useBus })}
                  />
                  Include the £7,500 Boiler Upgrade Scheme grant for heat pumps
                </label>
              ) : null}
            </section>
            <section class="measures" aria-labelledby="measures-title">
              <h2 id="measures-title">Every measure on your EPC</h2>
              <p class="muted mt-1">
                In the order your assessor listed them. Mark anything already done, rule out what
                isn't possible, and add your own quotes. The plan updates instantly.
              </p>
              <ol class="measure-list">
                {plan.measures.map((line) => (
                  <MeasureCard
                    key={line.id}
                    line={line}
                    inPlan={cheapestIds.has(line.id)}
                    quote={state.quotes[line.sequence]?.low ?? null}
                    onToggleDone={() =>
                      update({
                        completed: toggle(state.completed, line.sequence),
                        excluded: state.excluded.filter((s) => s !== line.sequence),
                      })
                    }
                    onToggleExcluded={() =>
                      update({ excluded: toggle(state.excluded, line.sequence) })
                    }
                    onQuote={(value) => {
                      const quotes = { ...state.quotes };
                      if (value === null) delete quotes[line.sequence];
                      else quotes[line.sequence] = { low: value, high: value };
                      update({ quotes });
                    }}
                  />
                ))}
              </ol>
            </section>
          </div>
        ) : null}

        <ExemptionList hints={plan.exemptionHints} />

        <div class="next">
          <section aria-labelledby="next-title">
            <h2 id="next-title">Next steps</h2>
            <ol>
              {headlineOption ? (
                <li>
                  Get at least two written quotes for the measures in your plan, and enter them
                  above to refine it.
                </li>
              ) : null}
              <li>
                Check grants. GOV.UK's{" "}
                <a href="https://www.gov.uk/get-home-energy-advice" rel="noopener">
                  Get Home Energy Advice
                </a>{" "}
                service checks eligibility for the Warm Homes: Local Grant (if your tenant
                qualifies), and the{" "}
                <a href="https://www.gov.uk/apply-boiler-upgrade-scheme" rel="noopener">
                  Boiler Upgrade Scheme
                </a>{" "}
                gives £7,500 towards a heat pump.
              </li>
              <li>
                Agree access and timings with your tenant; check freeholder or planning consent
                where needed.
              </li>
              <li>
                Keep every invoice: spend on relevant measures since 1 October 2025 counts towards
                the cap.
              </li>
              <li>
                Book a new EPC from an accredited assessor (
                <a href="https://www.gov.uk/get-new-energy-certificate" rel="noopener">
                  find one on GOV.UK
                </a>
                ) once the work is done, and no later than 30 September 2029.
              </li>
              {plan.bestWithinCap || plan.route === "unreachable" ? (
                <li>
                  If the home is still below C after spending the cap, register a cost cap
                  exemption.
                </li>
              ) : null}
            </ol>
            <button
              class="button button--secondary mt-3 no-print"
              type="button"
              onClick={() => window.print()}
            >
              Print or save as PDF
            </button>
          </section>
          <Feedback example={load.example} />
        </div>

        <section class="assumptions" aria-labelledby="assumptions-title">
          <h2 id="assumptions-title">Assumptions and limits</h2>
          <ul>
            {plan.assumptions.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
          <p class="muted mt-2">
            Reassessment spread {UNCERTAINTY.evidence}. Rules last checked{" "}
            {formatDate(RULES.lastChecked)}. <a href="/methodology/">How the estimates work</a> ·{" "}
            <a href="/insights/">What the data shows</a>.
          </p>
        </section>
      </div>
    </>
  );
}
