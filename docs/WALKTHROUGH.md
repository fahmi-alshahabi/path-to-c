# Walkthrough: own this codebase in about 4 hours

Work through this in order. Each block ends with questions. If you can answer them out loud, you're ready for an interview. The two guided changes at the end are deliberately small, so the project includes real work of your own.

Before you start, set up a terminal:

```powershell
cd C:\claudes_project\path-to-c; . .\scripts\env.ps1
```

## Hour 1: the product and the rules

1. Read [README.md](../README.md), then [REGULATIONS.md](REGULATIONS.md). The single most important rule is the 30 September 2029 lock-in.
2. Open <https://path-to-c.path-to-c-web.workers.dev/plan/?example=terrace>.
   - Tick "Already done" on loft insulation and watch the URL change.
   - Enter a quote, then switch the confidence target to 95%.
3. Search a real postcode on the home page, open a plan, and compare it with the EPC on GOV.UK's "Find an energy certificate" service.

**Check yourself**
- Why does the planner target a rating of 69 *before 30 September 2029* rather than the 2030 date?
- Why doesn't a new gas boiler count towards the £10,000 cap, and how does the plan show that?

## Hour 2: the core logic (`web/src/core/`)

Read the files in this order: `bands.ts`, `money.ts`, `epc.ts`, `rules.ts`, `optimise.ts`, `plan.ts`.

- `epc.ts → normaliseCertificate`: how a step's uplift comes from consecutive "rating after" values.
- `optimise.ts → evaluatePlan`:
  - expected rating = current + sum of uplifts;
  - variance = assessment² + each step's SD²;
  - in-sequence steps get SD 0.5; out-of-sequence steps get max(0.75, 0.2 × uplift).
- `optimise.ts → optimise`: the bitmask loop over all subsets, and the three selections (cheapest, safer, best within the cap). Read the comment on why "best within the cap" maximises the expected rating.
- `plan.ts → buildPlan`: how completed measures become free "required" candidates, and how exemption hints are chosen.

Run the tests and read `tests/core/optimise.test.ts`, especially the property test against brute force:

```powershell
cd web; npx vitest run
```

**Check yourself**
- What's the time complexity of the optimiser, and why is that acceptable here?
- Why is the threshold 68.5 and not 69?
- Explain the bug where maximising P(C) dropped loft insulation.

## Hour 3: the API, the UI and security

- `src/worker/index.ts`: the Hono routes, logging middleware (what is *not* logged and why), the rate limiter, and the error mapping.
- `src/worker/epcClient.ts`: bearer token, timeout, deduplicating search results by UPRN.
- `src/client/plan/App.tsx`: state in the URL (`urlState.ts`), `useMemo` re-planning, and the loading and error states.
- `public/_headers`: the CSP. Then read `tests/content.test.ts`, which enforces it.
- `e2e/`: Playwright tests, and how the API is mocked with `page.route`.

```powershell
npx playwright test --project=desktop
```

**Check yourself**
- Why is there no database? What would you need to add for saved portfolios?
- What stops someone using our API to scrape the EPC register?
- Why did CI fail on Linux but not Windows, and how was the test made deterministic?

## Hour 4: the data pipeline (`pipeline/`)

- `bulk.py`: the central directory read from the zip's tail, range requests per year, and incremental `zlib` inflation that stops at the cut.
- `epc.py`: compare it with `web/src/core/epc.ts`, then look at `tests/test_epc.py`, the cross-language contract tests.
- `study.py`: `recommendation_signatures` (why it was needed), `repeat_pairs`, and σ = SD(diff)/√2.
- [DATA_REPORT.md](DATA_REPORT.md): the numbers, plus every limitation you should mention unprompted.

```powershell
cd ..\pipeline; pytest -q; mypy src
```

**Check yourself**
- Why did "same features" pairs show a +6.6 mean change, and what fixed it?
- Why does the robust SD collapse to 0 for strict pairs, and what does that tell you about the register?
- Name two biases in the σ estimate and their directions.

---

## Guided change 1: "Copy link to this plan" button (about 45 minutes)

**Goal:** landlords share plans with agents and installers. Add a button that copies the plan's URL.

1. In `web/src/client/plan/App.tsx`, add state near the other hooks:
   ```tsx
   const [copied, setCopied] = useState(false);
   ```
2. Next to the "Print or save as PDF" button, add:
   ```tsx
   <button
     class="button button--secondary mt-3 no-print"
     type="button"
     onClick={async () => {
       await navigator.clipboard.writeText(window.location.href);
       setCopied(true);
     }}
   >
     {copied ? "Link copied" : "Copy link to this plan"}
   </button>
   ```
3. Add a test in `web/e2e/planner.spec.ts`:
   ```ts
   test("copies a shareable link", async ({ page, context }) => {
     await context.grantPermissions(["clipboard-read", "clipboard-write"]);
     await page.goto("/plan/?example=terrace&done=1");
     await page.getByRole("button", { name: "Copy link to this plan" }).click();
     await expect(page.getByRole("button", { name: "Link copied" })).toBeVisible();
     expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("done=1");
   });
   ```
4. Run `npx playwright test --project=desktop -g "copies"`, then `npm run check`.
5. Commit with your own message, push, check CI is green, and deploy with `npm run deploy`.

## Guided change 2: a new data insight (about 45 minutes)

**Goal:** report the share of private rentals below C by construction age band.

1. In `pipeline/src/pathtoc/study.py`, inside `run()`, after `rentals_current` is defined:
   ```python
   by_age = (
       rentals_current.assign(below_c=rentals_current["sap_current"] < 69)
       .groupby("construction_age_band")["below_c"]
       .agg(["count", "mean"])
       .query("count >= 200")
       .sort_index()
   )
   summary["below_c_by_age_band"] = {
       str(k): round(float(v), 3) for k, v in by_age["mean"].items()
   }
   ```
2. Run `pathtoc study` and look at `data/study/study-summary.json`. The bands use RdSAP letters (A = before 1900 … L = 2012 onwards).
3. Add one sentence and a small table to `docs/DATA_REPORT.md` and `web/insights/index.html`.
4. Run `pytest -q`, `ruff check .` and `mypy src`, then commit, push and deploy.

Once both changes are merged, you can truthfully say you built features and analysis in this codebase yourself.
