# Growth and monetisation

*An honest plan for a zero-budget product. Building it doesn't create demand; these are the steps that might.*

## Who it's for

| Segment | Size | Pain | Will they pay? |
|---|---|---|---|
| Small private landlords (1–4 homes), England and Wales | About 2.3 million landlords; about 2.5–2.9 million rentals below C | Confusing rules, a hard deadline, and fear of wasting thousands on the wrong works | Yes, modestly. A £9 report is trivial next to a £5,400 average spend. |
| Portfolio landlords (5–50 homes) | Tens of thousands | Need to prioritise spend across properties | Yes. Portfolio tools sell for £100s a year. |
| Letting agents | About 20,000 branches | Advising landlord clients on compliance | Possibly, as a white-label version (needs sales effort) |
| Tenants | Millions | Curious whether their home will be upgraded | No, but they bring traffic and word of mouth |

## Why someone would choose Path to C

The competitors and their gaps are researched in [IDEA_EVALUATION.md](IDEA_EVALUATION.md).

- **August's calculator** is generic: you enter bedrooms and a band. Path to C uses *your* certificate's own figures.
- **Kamma's Retrofit Explorer** is free only for NRLA members and refers you to installers. Path to C is free for everyone and earns nothing from installers.
- **Cotality and Domna** are enterprise tools sold through sales calls. Path to C needs no sign-up.
- **Unique:** Path to C gives the *probability* of reaching C, the 30 September 2029 lock-in route, and cap accounting that excludes new gas boilers.

## Monetisation, in order

1. **Keep the core free, forever.** The free core builds trust, wins search traffic and spreads by word of mouth.
2. **Voluntary tips through Ko-fi.** This is the first income source and is **live since 20 December 2026** at <https://ko-fi.com/fahmi_alshahabi>. A plain "Support Path to C" link sits in the footer, and a "Was this plan useful?" box follows each plan's next steps (ADR-012). Both are controlled by `SUPPORT_URL` in `web/src/site-config.ts`. The GitHub repo shows a Sponsor button.
   - **Fees** (Ko-fi's help page, checked 20 December 2026). Ko-fi takes 0% of one-off tips on its free option. New creators start in "Standard" mode, which takes 5% of tips as well, so switch it off. PayPal or Stripe then take their usual fee, about 3% + 30¢. Tips go straight to your PayPal or Stripe account.
   - ✅ **Owner setup, done 20 December 2026.** The steps are kept here in case the page is ever recreated:
     1. Sign up at ko-fi.com with your own email and password. Ko-fi's terms are yours to accept.
     2. Choose your page name. Your address becomes `ko-fi.com/<name>`.
     3. In **Settings → Payment**, connect PayPal or Stripe and set the currency to GBP.
     4. In **Settings → Payment**, turn **off** "Get all of Ko-fi" (Standard mode), so tips stay at a 0% Ko-fi fee.
     5. Optionally, add a description, for example: "I build Path to C, a free, independent planner that helps landlords reach EPC band C."
     6. Send Claude the page address. Claude sets `SUPPORT_URL`, adds `.github/FUNDING.yml` (a Sponsor button on the repo), deploys, and checks the live link.
   - **Tax.** Tips are paid to you, and any tax is your responsibility. If they add up, check GOV.UK's guidance on the £1,000 trading allowance.
3. **Landlord report, £9 per property.** A one-off, printable, evidence-ready pack containing:
   - the chosen plan, measure-by-measure costs and the consents to ask for;
   - a grant checklist;
   - an evidence checklist for cost cap or solid wall insulation exemptions, with space for quotes and invoices.

   Sell it through a **merchant of record** (Lemon Squeezy or Polar). They handle VAT and receipts, and issue a licence key that the Worker validates. There are no accounts, and no card data touches us.
   🧑 Needs the owner to open the account. Card verification is fine; payouts go to a UK bank account.
4. **Portfolio mode, £29 for up to 10 properties.** Paste a list of certificate numbers and get one table of routes, costs and priorities.
5. **Later:** letting-agent white label at £/month, only if inbound demand appears.

Installer lead generation is deliberately excluded. It would undermine the "independent" promise that differentiates the product.

### Realistic revenue

| Scenario | Monthly visitors | Plans viewed | Paid (1.5% of plans) | Revenue a month |
|---|---|---|---|---|
| No distribution | under 50 | under 20 | 0 | £0 |
| Weekly posting, months 1–3 | 300–1,500 | 100–500 | 1–7 | £9–£60 |
| Posting plus SEO plus one community "hit", months 4–12 | 2,000–10,000 | 700–3,500 | 10–50 | £90–£450 |

The success bar of **£10** is plausible within the first two months, *if* the posting happens. Without distribution, expect £0.

Tips usually convert worse than a paid product, but they cost nothing to build and can start as soon as the Ko-fi page exists. Two or three tips reach the £10 goal.

## Getting customers for free

1. **Data posts on LinkedIn, weekly, about 20 minutes each.** Each one shares a real number from the study ("X% of private rentals below C could reach it within the cap"), a chart or screenshot, and the link. This also builds your profile with UK employers.
2. **r/uklandlords and r/HousingUK.** Post value first: the insight, how it was worked out, and a request for feedback. Read each subreddit's self-promotion rules first.
3. **Property118 and landlord Facebook groups.** These are the same people, slightly older. Answer existing "how do I get to EPC C?" threads with a genuinely useful reply. In Facebook groups that allow it, add the link. On Property118, leave the link out of comments (their rules ban it) and put it in your profile bio, which they allow.
4. **SEO.** The rules page targets "EPC C 2030 rules", "EPC C by 2029" and "does a new boiler count towards the £10,000 cap". Six **property-type guides** are live at `/guides/` (terraced, semi-detached, detached, flat, maisonette, bungalow), each with its own numbers by construction era. They are generated from the study by `web/scripts/build-guides.ts`. The build emits `sitemap.xml`, and `robots.txt` points to it.
   - **"Can a rental with a gas boiler reach EPC C?"** is live at `/guides/gas-boiler/` (23 December 2026). It answers what landlords ask since the December announcement: can a gas-heated rental reach C, must they replace the boiler, and does a new one count towards the cap. The pages that rank today explain the rules; this one adds figures from 116,923 gas-heated rentals. Allow a few weeks for Google to rank it, then check Search Console → Performance for "gas boiler" queries.
   ✅ **Google Search Console, done 20 December 2026.** It is a URL-prefix property, verified with an HTML tag on the home page; don't remove that tag. The sitemap is submitted, and Google's live test says "Page can be indexed".
   - The home page is on Google, and indexing was requested for the gas boiler guide on 23 December 2026. For any new page, use "Request indexing" in the URL Inspection bar once (there's a daily quota).
   - Optional: [Bing Webmaster Tools](https://www.bing.com/webmasters) can import the verified site from Search Console in one step. It needs you to sign in there.
   - **Local figures** are live at `/insights/areas/` (24 December 2026): the share of private rentals below C in 100 postcode areas, with a map. It targets "EPC C rentals in <town>". An address such as `/insights/areas/#BS` opens one area.
5. **Local papers, January 2027.** Every area has its own figure now, so each paper gets its own story. Send one short email per paper, with the figure, what's behind it, and the link to its area. **The owner approves each email before it goes.** Start with the areas that have the most to say:

   | Area | Below C | The story |
   |---|---|---|
   | Carlisle (CA) | 56% | The highest in England and Wales |
   | Truro (TR) | 55% | Second highest, and only a third of those could get there within the cap |
   | North Wales (LL) | 53% | The highest in Wales |
   | Birmingham (B) | 47% | Homes like these would usually be at 38%. The data can't say why |
   | Bristol (BS) | 32% | Better than average, and where the planner was made |
   | Liverpool (L) | 26% | One of the lowest, when homes like these would usually be at 34% |
   | Newcastle (NE) | 24% | The second lowest anywhere |

   - Always give the margin, and say that these are rentals assessed since June 2025, not every rental.
   - Check each paper's own rules and contact page first. If there's no reply after a week, leave it there.
6. **Letting agents.** Email ten local agents with an offer: a free tool their landlords can use, with no catch.

## 90-day plan (owner time: about 1 hour a week)

| Week | Action |
|---|---|
| 1 | ~~Make the repo public~~, ~~set up Ko-fi~~ and ~~submit the sitemap to Google~~ (all done). Post the LinkedIn launch post and the Reddit feedback post (drafts below). |
| 2 | Post the backtest data post (draft below). It's the strongest CV story. |
| 2–4 | One data post a week. Reply to every comment. Note every feature request in GitHub Issues. |
| 5 | Decide on the paid report: build it if there are 100 or more plans a week (Cloudflare metrics). Otherwise, improve SEO pages first. |
| 6–12 | Keep the weekly posts going. Do one press pitch and one letting-agent outreach batch. |
| 12 | Review against the pivot triggers in IDEA_EVALUATION.md. |

## Metrics to watch

| Metric | Where | Target |
|---|---|---|
| Search impressions and clicks | Google Search Console → Performance | First impressions within about 4 weeks; guides ranking for "<type> EPC C" queries by month 3 |
| Page views, by page and by referring site (LinkedIn, Reddit, share links, search engines) | `npm run stats` in `web/` (below) | A spike after each post; "share-page" visits show the LinkedIn share links working |
| Example-plan views | `npm run stats`, the "Example plan" column | The main LinkedIn link, so it should track LinkedIn posts |
| Lookups (postcode searches) | `npm run stats`, the "Searches" column | 100+ a week by week 6 |
| Plans viewed (real properties) | `npm run stats`, the "Plans" column | 40%+ of lookups |
| "Was this plan useful?" (Yes / No at the end of each plan) | `npm run stats`, the last table | Mostly Yes on real properties. If Nos build up, open a few plans yourself, look for what's missing, and read the posts' comments |
| Tips | Ko-fi dashboard | £10 in total (the goal) |
| Paid reports (if built) | Merchant of record dashboard | At least one |

**How to read the numbers.** From the project root, run `. .\scripts\env.ps1`, then `cd web` and `npm run stats` (the last 14 days) or `npm run stats -- 60` (the last 60). It prints page views, example-plan views, searches, searches with no results, plans and errors per day, then where visitors came from and the most viewed pages. The counts are kept indefinitely, are plain numbers per day, and identify no one (ADR-013), so they're safe to quote in posts and on a CV.

- Page views are a floor. Browsers that block the count, or that send Global Privacy Control or Do Not Track, aren't counted. Searches and plans are counted on the server, so they're complete.
- There are no unique visitors, on purpose: counting people would need an identifier.
- "share-page" means a visit through the GitHub Pages share links, which in practice means LinkedIn. "direct" means the browser sent no referrer, which includes many app in-browsers.
- Workers Logs (Cloudflare → Workers & Pages → path-to-c → Observability) still hold the individual requests for 3 days, with `route`, `status`, `cache`, the number of results and the postcode's first half, if you need detail. GitHub → the repo → Insights → Traffic shows README views and referring sites for the last 14 days.

## Links to use when sharing

**On LinkedIn, always use the share links below.** LinkedIn's crawler can't connect to `*.workers.dev` addresses (confirmed with its Post Inspector, 20 December 2026), so a direct link shows no preview at all.

The share links show the branded preview image, title and description, then forward visitors straight to the same page on the live site. They're published on GitHub Pages by `scripts/publish-share-pages.ps1`.

| Page | Share link |
|---|---|
| Home | https://fahmi-alshahabi.github.io/path-to-c/ |
| Example plan | https://fahmi-alshahabi.github.io/path-to-c/example/ |
| The 2030 rules | https://fahmi-alshahabi.github.io/path-to-c/rules/ |
| Data insights | https://fahmi-alshahabi.github.io/path-to-c/insights/ |
| Guides | https://fahmi-alshahabi.github.io/path-to-c/guides/ (and `/guides/terraced-house/`, `/guides/flat/` and so on) |

On Reddit and in forums, text posts don't show previews, so the direct `workers.dev` links are fine and look more trustworthy. To check how any link will look on LinkedIn, paste it into [LinkedIn's Post Inspector](https://www.linkedin.com/post-inspector/). That also refreshes LinkedIn's cached preview.

**For "who's behind this?" and "what's the catch?" replies**, link the About page: <https://path-to-c.path-to-c-web.workers.dev/about/>. It covers who makes it, why it's free, the honest limits, the accuracy test, the data sources and the AI disclosure, so one link answers most trust questions in a thread.

## Images for the posts

Posts with an image get more attention. [docs/launch/](launch/README.md) has two portrait images, each with ready-made alt text:
- `launch-plan.png`: the live example plan on a phone, for the launch post;
- `backtest.png`: "Did homes reach C as often as the planner said?", for the data post.

`web/scripts/post-images.mjs` makes them from the live site and the study's results files, so they always match the site. Re-run it after a data refresh.

## Launch-day checklist

1. **Five-minute check before posting.** On your phone, open the example plan and search a postcode you know. If anything looks wrong, don't post yet: fix it first.
2. **LinkedIn:** use a share link from the table above, never the `workers.dev` address. Paste it into the Post Inspector once, so the preview is fetched before anyone sees the post. Attach the matching image from `docs/launch/` and paste its alt text. With an image attached, LinkedIn shows the image instead of the link preview, so keep the share link in the text.
3. **Reddit:** read the subreddit's rules on self-promotion, and post as a text post with the links in the body. Say plainly that you built it and want feedback.
4. **Reply to comments within the first hour or two.** Early replies keep a post visible. For "who's behind this?" or "what's the catch?", link the About page. For "how accurate is it?", link the insights page's `#backtest` section.
5. **Turn feedback into issues.** Note each concrete request or bug as a GitHub issue, without the commenter's personal details.
6. **The next day and after a week,** run `npm run stats` (see "Metrics to watch"), and note GitHub traffic (kept 14 days), Ko-fi and the posts' own statistics.

## Ready-to-post drafts (for the owner to post; Claude doesn't post as you)

### LinkedIn, launch

> Under plans the government confirmed in January, every privately rented home in England and Wales will need a higher energy standard from 1 October 2030. Fines would go up to £30,000. (It still needs Parliament's approval.)
>
> One detail that's easy to miss: if your rental reaches **band C on today's EPC rating, on an EPC lodged by 30 September 2029**, it would count as compliant until that EPC expires. That can be up to 10 years.
>
> I've launched **Path to C**, a free, independent planner. It reads a property's real EPC and finds the cheapest combination of upgrades that is *likely* to reach C. It shows the odds, the £10,000 cost cap, and which spending doesn't count towards it (a new gas boiler doesn't).
>
> No sign-up, no installer commissions, and the code is open source. It's built with an AI coding agent as my engineering partner; the methodology and tests are public.
>
> 👉 https://fahmi-alshahabi.github.io/path-to-c/
>
> If you're a landlord or letting agent, I'd love your feedback. #EPC #Landlords #NetZero #PropTech

### LinkedIn, data post: "I tested my planner against reality"

> Forecasts are easy. Checking them is the interesting part.
>
> Path to C forecasts what a rental's next EPC will say after specific upgrades. So I went back to the government's EPC register (1.1 million certificates from 2025–26). There I found 587 homes with two EPCs where some recommended measures disappeared between them, a sign they'd been installed, and nothing else recorded changed. I gave my planner each home's first certificate and the works done, then compared its forecast with the real next EPC.
>
> 📏 Works done in the certificate's order (143 homes): the median error was 1 SAP point, and 94% landed inside the planner's 90% range.
> ✅ It never over-promised. All 25 homes it gave an 80–95% chance of band C reached C.
> ☀️ The surprise: solar PV added a median of 14 points on the next EPC, against 6 on the certificate's own estimate (252 homes).
>
> The backtest also settled a modelling question: how much to correct for diminishing returns when upgrades are done out of order. Applying a quarter of the effect seen across homes removed the bias. Half looked slightly better on average error but over-promised, and over-promising is the expensive mistake in a compliance tool.
>
> Method, code and caveats are all public: https://github.com/fahmi-alshahabi/path-to-c/blob/main/docs/DATA_REPORT.md
> Free planner: https://fahmi-alshahabi.github.io/path-to-c/
>
> #DataScience #EPC #Landlords #Python #TypeScript

### Reddit, r/uklandlords (data post)

The group's rules (checked 21 December 2026): no spam, and no direct advertising or soliciting business. Informative, community-specific content may include a link to your own site, and unsure posters should message the moderators. So this post leads with findings landlords can use, says plainly that the site is yours, and leaves the link out until someone asks (then reply with <https://path-to-c.path-to-c-web.workers.dev/insights/>). New accounts can't message these moderators, and spam filters are hard on new accounts that post links. Once the account has some history, the message below can go to them.

> **Message to the moderators:** Hi, I'd like to post some findings on how many rentals below EPC C can get there within the £10k cap, from 1.1 million public EPCs. It would include one link to the full numbers on my own site, which is free with no sign-up. Is that OK under rules 4 and 5? Happy to change it or leave the link out.

> **Title:** I analysed 1.1 million EPCs: about half of rentals below C can likely get there within the £10k cap
>
> I wanted to know how realistic EPC C is for ordinary rentals, so I went through 1.1 million certificates from the public register (2025–26). For 20,000 private rentals below C, I worked out the cheapest mix of their own EPC's recommendations that's likely to reach it.
>
> **What I found**
>
> - 36% of private rentals are below C. The typical one is 6 points short.
> - 53% of those can likely reach C within £10,000. Another 30% could, but only by spending more. For 17%, it's unlikely even with everything on the certificate.
> - Terraces do best (58% within the cap), then flats (56%) and semis (51%). Bungalows (35%) and detached houses (31%) are hardest.
> - Solar panels, solid wall insulation and floor insulation came up most in the cheapest routes.
>
> **Worth knowing before you spend**
>
> - A new gas boiler can raise your rating, but it doesn't count towards the £10,000.
> - Two EPCs on the same unchanged home can differ. About 1 in 6 landed in a different band, so aim a few points above the line, not exactly 69.
> - Under the government's January plans, a C on today's rating, lodged by 30 September 2029, counts until that EPC expires. That still needs to go through Parliament.
>
> The costs are the EPCs' own estimates, so real quotes will differ, and it's a big sample rather than every home.
>
> The full numbers and method are on a free site I made. I've left the link out so this isn't an advert, but I'm happy to share it if anyone wants it.
>
> Does this match what you're seeing with yours? I'm curious what people have been quoted.

**Setting up the Reddit account** (done by the owner; Reddit doesn't let Claude in):

- **Username:** `PathToC_maker`. It says openly that you made the tool. Reddit usernames can't be changed later. Spares: `PathToC_dev`, `EPC_planner_uk`.
- **Display name:** Path to C
- **About:** I built Path to C, a free tool that finds the cheapest route to EPC C for rentals in England and Wales. No sign-up, no commissions. Feedback welcome.
- **Picture:** `docs/launch/avatar.png`
- Confirm the email address, join r/uklandlords and read its rules. Leave a few helpful comments first: many groups hide posts from brand-new accounts. If the rules ask, message the moderators before posting.

### Property118, readers' article

**Published 22 December 2026:** <https://www.property118.com/do-epc-upgrades-really-add-the-points-they-promise/>. Replying to comments needs a free account.

- **The owner uses the site by hand; Claude doesn't.** Their [terms](https://app.termly.io/policy-viewer/policy.html?policyUUID=3de8926e-8e2e-4337-a36c-91a3e82dd138) ban automated use, including sending comments. Claude drafts the replies, and the owner pastes them in or asks the editors to add them. (Claude submitted the article through their form on 21 December, at the owner's request, before reading those terms.) Email to the editors is fine.
- **Naming the planner in comments:** not allowed unless the editors agree. On 23 December, with the owner's go-ahead, Claude emailed them from the owner's Gmail to ask, because a reader wanted the name. A second email that day asked them to add the owner's replies to the first four comments, with the reply that names the planner only if they agree. If they'd rather the owner posted them, it means joining (name, email and an activation link).
- **Profile bio:** their [membership page](https://www.property118.com/create-free-membership/) says a bio can promote your business and include a website, so the link belongs there. `npm run stats` counts visits from the site as "property118".

> **Bio:** Software developer and data scientist. I run Path to C, a free tool for landlords in England and Wales. It reads your property's EPC and finds the cheapest upgrades likely to get it to band C: https://path-to-c.path-to-c-web.workers.dev

Submitted through <https://www.property118.com/readers-questions-2/>; no account needed, and editors review it within two working days. Their rules ban links to, and contact details for, any site you have an interest in, so it declares the interest without a link or a name. It answers a question asked in their April 2026 thread on the cost of EPC C (68 comments).

> **Title:** Do EPC upgrades really add the points they promise? I checked
>
> Do EPC upgrades really add the points the certificate promises? A reader asked that here in April, in "What's the true cost for landlords to get properties to EPC C by 2030?", so I checked it against the public EPC register.
>
> I'm a software developer and data scientist, not a landlord. I went through 1.1 million certificates lodged in 2025 and 2026. Then I looked for homes with two EPCs, where some of the recommended measures had gone from the second one and nothing else recorded had changed.
>
> Did the points turn up?
>
> - Mostly, yes. 143 homes had done the first steps on their certificate, in the order listed. The typical gap between the new rating and the figure printed on the old EPC was 1 point.
> - Solar did better than promised. In 252 homes where solar panels were the only recorded change, the rating rose by a typical 14 points, against 6 on the certificate. I can't say for certain why. Batteries and the details of the real system are likely reasons.
> - The order matters. The points printed beside each measure assume you've already done the ones above it.
> - Aim past the line. I also found 404 homes assessed twice with nothing recorded as changed. About 1 in 6 landed in a different band, so a plan that lands exactly on 69 is a gamble.
>
> Can a typical rental get to C for £10,000?
>
> 36% of the private rentals I looked at are below C. For 20,000 of them, I worked out the cheapest mix of their own EPC's recommendations that's likely to reach C:
>
> - 53% can probably do it within the £10,000 cap.
> - 30% can probably do it, but only by spending more.
> - 17% probably can't, even with everything on the certificate.
>
> Terraces do best (58% within the cap), then flats and maisonettes (56%) and semis (51%). Bungalows (35%) and detached houses (31%) are hardest.
>
> Some cautions. The costs are the EPCs' own estimates. They won't include making good, or the damp problems several of you described in April. It's a large sample rather than every home. And the rule that a C lodged by 30 September 2029 counts until that EPC expires is the government's January plan, which still needs Parliament's approval.
>
> I should declare an interest: I've built a free planner from this data. The rules here don't allow links to your own website, so I've left it out.
>
> What I'd really like to know is what the data can't show me. If you've done upgrades and had a new EPC since, did you get the points you were promised? Was anyone's result far off, in either direction?

### Press pitch: landlord news sites

Landlord news sites run data stories often, and an article links back to its source. **Landlord Today** takes story ideas at press@landlordtoday.co.uk; **LandlordZONE's** newsroom uses the form at <https://www.landlordzone.co.uk/contact>. (LandlordZONE's *forum* is off limits: it bans promoting your own product.)

**Sent to both on 21 December 2026**, with the owner's go-ahead. The LandlordZONE form version opened with "I have a data story that may suit your newsroom", under the subject "For your newsroom: about half of below-C rentals can reach EPC C within the £10,000 cap". If neither replies within a week, one short follow-up is fine, but don't send more than that.

> **Subject:** EPC data story: about half of below-C rentals can reach C within the £10,000 cap
>
> Hello,
>
> I've analysed 1.1 million EPCs from the government's register to see how realistic EPC C is for rentals:
>
> - 36% of private rentals are below band C.
> - Of those, 53% can probably reach C within the £10,000 cost cap. Another 30% probably could, but only by spending more. 17% are unlikely to, even with every measure on their certificate.
> - Terraced houses do best (58% within the cap) and detached houses worst (31%).
> - About 1 in 6 homes that were assessed twice, with nothing recorded as changed, landed in a different band.
> - In 252 homes where solar panels were the only recorded change, the rating rose by a typical 14 points, against 6 on the certificate.
>
> It's a large sample of certificates lodged in 2025 and 2026, not every home, and the costs are the certificates' own estimates. The full numbers, method and caveats are here: https://path-to-c.path-to-c-web.workers.dev/insights/
>
> I'm an independent developer in Bristol, and I also made the free planner on that site. It has no sign-up and no installer commissions. You're welcome to use the figures with a link to the source, and I'm happy to answer questions.
>
> Best wishes,\
> Fahmi Alshahabi

### Other places, checked 21 December 2026

**Before Claude uses any site for you, it should read that site's terms on automated use.** Reddit blocks Claude and Property118's terms ban it, so you post on both yourself.

- **OpenRent Community** (landlords and tenants): genuinely useful posts are fine, and links aren't banned. It needs an account. Best used by answering EPC questions.
- **Hacker News, "Show HN"** (developers): free tools without a sign-up are welcome, and it's good for a CV. Post it only after doing the WALKTHROUGH.md changes, because readers ask the author detailed technical questions, and say openly that it was built with an AI coding agent.

### Facebook group reply (to "how do I get to C cheaply?" threads)

> One thing worth knowing: under the government's January plans for 2030 (still to go through Parliament), if your EPC shows C on today's rating and was lodged before 1 Oct 2029, you'd be compliant until it expires. So it's worth getting there before the cut-off. Your existing EPC already lists the rating after each recommended step. I made a free tool that works out the cheapest combination from those figures, if it helps: https://path-to-c.path-to-c-web.workers.dev (no sign-up).
