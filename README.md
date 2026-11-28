# Flakeprint demo: Playwright e2e

**Tiny Shop** is a small web app (plain HTML/JS, no framework) with a fake JSON backend (`server.js`, Node, no dependencies) that answers with random latency. It has 14 Playwright browser tests (Chromium only). Most are solid; **5 are flaky on purpose**, each with one real-world cause, so [Flakeprint](https://github.com/raunaksahahere/flakeprint) has something to find.

The app: a product list with search, an "Add to cart" button per product, a cart drawer that slides in, checkout with an order confirmation, and a dark-mode toggle saved in `localStorage`. Playwright starts the server itself (`webServer` in `playwright.config.ts`).

## The flaky tests

Each one is marked in the code with `// FLAKY (demo): <cause>` and a comment with the correct fix (not applied).

| Test | File | Cause | Fails | Correct fix |
|---|---|---|---|---|
| search narrows the list to matching products | `tests/search.spec.ts` | Fixed `waitForTimeout(750)` racing a UI update that takes variable time (200 ms debounce + 150–650 ms API latency) | 15% (2/13) | Drop the sleep; `await expect(page.getByTestId('product')).toHaveCount(2)` |
| cart drawer slides fully into view | `tests/cart.spec.ts` | Reads the drawer's position after a 250 ms sleep, while its 150 ms CSS slide-in (started after a 20–200 ms fetch) may still be running | 23% (3/13) | Wait for the end state: `await expect(drawer).toBeInViewport({ ratio: 1 })`, or `reducedMotion: 'reduce'` and no transitions in tests |
| cart survives a page reload | `tests/cart.spec.ts` | Network-response race: the badge updates optimistically, the test reloads before `POST /api/cart` answers (about 1 in 4 takes 0.6–1.2 s) | 23% (3/13) | `Promise.all([page.waitForResponse(r => r.url().endsWith('/api/cart') && r.request().method() === 'POST'), addButton.click()])` before reloading |
| new visitors get the light theme | `tests/preferences.spec.ts` | Test order / shared storage state: another test re-saves the shared `storageState` file with `theme=dark` in `localStorage`; whether this test's context is created before or after that save depends on parallel scheduling | 15% (2/13) | Never write a shared storage-state file from a test; give this test a fresh state: `test.use({ storageState: { cookies: [], origins: [] } })` |
| checkout shows the order confirmation | `tests/checkout.spec.ts` | CI-only slowness: a 1.5 s assertion timeout tuned on a fast laptop; API latency plus a CPU-bound receipt step goes over it on slower CI runners (passes locally) | 50% (5/10) before a retune to ~25% | Don't hand-tune timeouts per machine: use the default `expect` timeout (or set it per environment in the config) |

"Fails" is the share of CI attempts on GitHub's `ubuntu-latest` in which the test failed, from this repo's first 13 attempts (the checkout test was retuned after them to aim for ~25%). The other 9 tests passed every time. Locally the first four flip at similar rates; the checkout test should pass, since it only runs out of time on 4-vCPU runners.

## Run it locally

```bash
npm ci
npx playwright install chromium
npx playwright test
```

Run it a few times: different tests fail on different runs. The JUnit report is written to `reports/junit.xml`. `scripts/junit-file-reporter.ts` adds the test file path (`file="tests/…"`) to each suite, because Playwright's JUnit reporter leaves it out and Flakeprint's **Propose fix** needs it. Playwright `retries` stay at 0 on purpose: Flakeprint gets its evidence from re-running the CI job (see below), not from in-framework retries.

To see Flakeprint's verdict locally, run the suite several times with the Flakeprint CLI (download `flakeprint.mjs` from a [release](https://github.com/raunaksahahere/flakeprint/releases)):

```bash
node flakeprint.mjs stress --runtime local --runs 5 --env TZ=UTC --results 'reports/junit*.xml' -- node node_modules/@playwright/test/cli.js test
```

(Call Playwright's CLI by path here: `stress` copies the folder for each run, and the copied `node_modules/.bin` links still point at the original folder. On CI, `stress.yml` uses `npm run test:stress`, which installs into each fresh copy.)

## How Flakeprint shows them

CI is in `.github/workflows/`:

- **`e2e.yml`** runs the tests on every push, pull request and manual dispatch, then the Flakeprint action (`raunaksahahere/flakeprint@v0`) records each attempt to the **`flakeprint-data`** branch of this repo. When a run fails, **Re-run failed jobs**: a test that failed in one attempt and passed in another on the same commit is **confirmed flaky**. A first failure alone is only a *new failure*, never called flaky. Several runs of the same commit (manual dispatches) count as well.
- **`stress.yml`** (manual) runs the suite N times per environment (`TZ=UTC` and `TZ=Asia/Kolkata`) through Flakeprint's reusable stress workflow and lists flaky and environment-dependent tests in its job summary.

In the Flakeprint dashboard, open this repository:

- **Overview / Flaky tests**: the flaky tests above with their flake rate (and credible interval), run timeline, error fingerprints and links to the failed and the passed attempt. The solid tests stay healthy.
- **Explain** (test page): the recorded facts first (when it failed, with which error, on which commit), then the AI's hypothesis, shown separately. Good ones to try: *cart survives a page reload* (the error shows `Expected "1" / Received "0"` after a reload) and *search narrows the list…* (`Expected 2 / Received 8`).
- **Propose fix** (test page, flaky tests, needs push access): sends the facts and the test file (found through the `file` attribute in the JUnit report) to the AI and opens a **draft** pull request labelled `flakeprint-fix`. Compare it with the "Correct fix" column.
- **Run stress** (Runs page, needs push access): dispatches `stress.yml` with `runs` (1–10); the run's summary shows the flips per environment.
