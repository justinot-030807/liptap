import { JUDGES, TACTIC_LIST } from '../../src/data/battle';
import { formatPeso } from '../../src/lib/utils';
import { expect, test } from './fixtures';
import {
  activate,
  enterStage,
  expectFitsViewportHeight,
  expectScreen,
  expectWithinViewport,
  finishDrill,
  heading,
  launchCareer,
  openContinue,
  openFastSim,
  openNewCareer,
  openTab,
  openTitle,
  playBattle,
  readSave,
  saveCareer,
  screenshot,
  startDrill,
  starter,
} from './gameplay';

test('title shows a new-career form', async ({ page }) => {
  await openTitle(page);
  await expectFitsViewportHeight(page, 'Title');
  await expectWithinViewport(page.getByRole('button', { name: 'New Career', exact: true }), 'New Career');
  await expectWithinViewport(page.getByRole('button', { name: 'Continue (0)', exact: true }), 'Continue (0)');
  await screenshot(page, 'title');

  const dialog = await openNewCareer(page);
  const launch = dialog.getByRole('button', { name: `Launch label with ${starter}`, exact: true });
  await expect(launch).toBeEnabled();
  const picker = dialog.getByRole('button', { name: new RegExp(starter), pressed: true });
  await expect(picker, 'Default starter picker button is selected').toBeVisible();
});

test('completing a studio drill increases the roster Bars stat', async ({ page }) => {
  const advanceTime = await openFastSim(page);
  await launchCareer(page);
  await expectFitsViewportHeight(page, 'Studio');
  await screenshot(page, 'studio');

  const openRoster = () => openTab(page, /\bRoster\b/, 'Your crew');
  await openRoster();
  const bars = page.getByRole('progressbar', { name: 'Bars', exact: true });
  const startingBars = Number(await bars.getAttribute('aria-valuenow'));
  expect(startingBars).toBeGreaterThan(0);
  await openTab(page, /\bStudio\b/, 'Studio Floor');
  await startDrill(page);
  await finishDrill(page, advanceTime);

  await openRoster();
  await expect(bars).toBeVisible();
  expect(Number(await bars.getAttribute('aria-valuenow'))).toBeGreaterThan(startingBars);
  await openTab(page, /^Almanac\b/, 'Almanac & Cash');
});

test('a showcase plays all three rounds and awards the scorecard purse and fame', async ({ page }) => {
  const advanceTime = await openFastSim(page);
  await launchCareer(page);
  const before = (await readSave(page, 'auto')).state;
  await openTab(page, /\bBattles?\b/, 'Showcase Matchmaking');
  await activate(page.getByRole('button', { name: 'Book & Prepare', exact: true }));
  const stage = await enterStage(page);
  await expectFitsViewportHeight(page, 'Battle Stage');
  const soloTactics = TACTIC_LIST.filter((tactic) => !tactic.teamOnly);
  expect(soloTactics, 'Six solo tactics exist').toHaveLength(6);
  for (const tactic of soloTactics) {
    await expectWithinViewport(
      stage.getByRole('button', { name: new RegExp(`^${tactic.name}\\b`) }),
      `Tactic ${tactic.name}`,
    );
  }
  await expect(stage.getByRole('img', { name: 'Host', exact: true })).toBeVisible();
  await screenshot(page, 'battle-stage');

  await playBattle(stage, async () => {
    await expectScreen(page, stage.getByText(/^Live playback · Event/), 'Round playback');
    await advanceTime(45_000);
  });
  // Reduced-motion users receive the full scorecard immediately.
  await expect(page.getByRole('button', { name: 'Reveal all votes' })).toHaveCount(0);
  await expect(page.getByText(/^R1: [AB]$/)).toHaveCount(3);
  const regulationRows = page.getByRole('row').filter({ hasText: /Round [123]/ });
  await expect(regulationRows).toHaveCount(3);
  await advanceTime(5_000);
  await screenshot(page, 'scorecard');

  const after = await saveCareer(page, 'slot-1', advanceTime);
  expect(after.battles.history).toHaveLength(1);
  const result = after.battles.results[after.battles.history[0]];
  expect(result.rounds.slice(0, 3).map(({ number }) => number)).toEqual([1, 2, 3]);
  expect(new Set(result.judges.map(({ judgeId }) => judgeId)).size).toBe(3);
  for (const { judgeId } of result.judges) {
    const judge = JUDGES.find(({ id }) => id === judgeId);
    expect(judge, 'Scorecard judge exists').toBeDefined();
    await expect(page.getByText(judge!.name, { exact: true })).toBeVisible();
  }
  expect(result.rewards.purse).toBeGreaterThan(0);
  expect(result.rewards.labelFame).toBeGreaterThan(0);
  const premiereRevenue = after.videos[result.videoId].adRevenueTotal;
  expect(after.finances.cash).toBe(before.finances.cash + result.rewards.purse + premiereRevenue);
  expect(after.studio.labelFame).toBe(before.studio.labelFame + result.rewards.labelFame);
  const hud = page.getByRole('banner');
  await expect(hud.getByText(formatPeso(after.finances.cash), { exact: true })).toBeVisible();
  const fame = hud.getByText('Fame', { exact: true }).locator('..');
  await expect(fame.getByText(String(after.studio.labelFame), { exact: true })).toBeVisible();
});

test('the Rookie Cypher Open winner earns a trophy through the finals', async ({ page }) => {
  test.setTimeout(150_000);
  const advanceTime = await openFastSim(page);
  // The manager name participates in the career seed. This career wins with
  // Lodi's Wordplay Scheme after one Multis Notebook drill.
  await openNewCareer(page);
  await page.getByLabel('Manager name', { exact: true }).fill('Echo');
  await launchCareer(page);
  await startDrill(page);
  await finishDrill(page, advanceTime);
  const openLeagues = () => openTab(page, /\b(?:Tournaments|Leagues)\b/, 'Tournaments & Brackets');
  const sections = page.getByRole('group', { name: 'League sections' });
  const openBracket = () => activate(sections.getByRole('button', { name: /^Bracket\b/ }));
  const tournamentName = 'Rookie Cypher Open';

  await openLeagues();
  const tournament = page.getByRole('article').filter({ has: heading(page, tournamentName) });
  await activate(tournament.getByRole('button', { name: 'Register (1v1)', exact: true }));
  const registration = page.getByRole('dialog', { name: `Enter ${tournamentName}` });
  await expectScreen(page, registration, 'Tournament entry');
  await activate(registration.getByRole('button', { name: new RegExp(`^${starter}\\b`) }));
  await activate(registration.getByRole('button', { name: 'Confirm Entry', exact: true }));
  const bracket = page.getByRole('region', { name: 'Bracket', exact: true });
  await expectScreen(page, bracket, 'Bracket');
  await advanceTime(5_000);
  await screenshot(page, 'bracket');

  for (const round of ['Quarterfinals', 'Semifinals', 'Finals']) {
    await test.step(`Win the ${round.toLowerCase()}`, async () => {
      await activate(page.getByRole('button', { name: `Battle Now (${round})`, exact: true }));
      const stage = await enterStage(page);
      await playBattle(stage, async () => {
        const skip = stage.getByRole('button', { name: 'Skip Round', exact: true });
        await expectScreen(page, skip, 'Round playback');
        await activate(skip);
      });
      await advanceTime(5_000); // Allow the verdict notifications to clear.
      await openLeagues();
      await openBracket();
      await expectScreen(page, bracket, `Bracket after ${round}`);
    });
  }

  await activate(sections.getByRole('button', { name: 'Trophies', exact: true }));
  const shelf = page.getByRole('region', { name: 'Trophy Shelf' });
  await expectScreen(page, shelf, 'Trophy Room');
  await expect(shelf.getByText('1 total earned', { exact: true })).toBeVisible();
  await expect(shelf.getByText('Rookie Cypher Plaque', { exact: true })).toBeVisible();
  await expect(shelf.getByText(starter, { exact: true })).toBeVisible();
});

test('reloading and continuing restores the whole manual save state', async ({ page }) => {
  const advanceTime = await openFastSim(page);
  await launchCareer(page);
  await startDrill(page);
  const before = await saveCareer(page, 'slot-1', advanceTime);
  expect(before.training.active).toHaveLength(1);
  expect(before.clock.paused).toBe(true);
  await finishDrill(page, advanceTime);

  await page.clock.resume();
  await page.reload();
  await expectScreen(page, heading(page, 'LIPTAP'), 'Reloaded Title');
  const autosave = (await readSave(page, 'auto')).state;
  expect(autosave.clock.totalTicks).toBeGreaterThan(before.clock.totalTicks);
  expect(autosave.training.active).toHaveLength(0);

  const dialog = await openContinue(page, 2);
  const slot = dialog.getByText('slot-1', { exact: true }).locator('xpath=ancestor::div[.//button][1]');
  await activate(slot.getByRole('button', { name: 'Continue', exact: true }));
  await expectScreen(page, heading(page, 'Studio Floor'), 'Continued Studio');
  await expect(page.getByRole('progressbar', { name: `${starter} training progress` })).toBeVisible();
  const after = await saveCareer(page, 'slot-2', advanceTime);
  // Saving again stamps the new write time.
  expect(after).toEqual({ ...before, meta: { ...before.meta, updatedAt: after.meta.updatedAt } });
});
