import { expect, test, type Page } from '@playwright/test';
import { SEED, recordOn, saveRecording } from './recorder';
import { dismissBattleAnimation, dismissRewardPopup, expectPlayerPhase, expectTurnNumber } from '../../tests/browser/settingsMenu';
test.beforeEach(async ({ page }) => { await recordOn(page); });
test.afterEach(async ({ page }, info) => { await saveRecording(page, info, 'chapter1'); });
import mapJson from '../../data/maps/chapter_01_talys.json' with { type: 'json' };
import type { MapData, Position } from '../../src/core/grid/types';
import type { ExtendedUnitState } from '../../src/core/data/chapterData';
import { TerrainRegistry } from '../../src/core/grid/terrain';
import { calculateMovementRange } from '../../src/core/grid/pathfinding';

const map = mapJson as MapData;
const gate = { x: 4, y: 4 };
const terrains = new TerrainRegistry();

function movementRange(actor: ExtendedUnitState, units: ExtendedUnitState[]): Position[] {
  return Array.from(calculateMovementRange(actor.unit, {
    map,
    terrains,
    units: units.map(({ unit }) => unit),
  }).values(), ({ position }) => position);
}

async function readBattle(page: Page): Promise<{ units: ExtendedUnitState[]; turn: number }> {
  return page.evaluate(async () => {
    const winState = (window as any).__WATER_EMBLEM_STATE__;
    if (winState?.extendedUnits && winState?.turnState) {
      return {
        units: winState.extendedUnits,
        turn: winState.turnState.turnNumber,
      };
    }
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('water_emblem');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const state = await new Promise<{ units: ExtendedUnitState[]; turn: number }>((resolve, reject) => {
      const request = db.transaction('saves').objectStore('saves').get('main');
      request.onsuccess = () => {
        if (!request.result) return reject(new Error('Save not found'));
        resolve({
          units: request.result.extendedUnits,
          turn: request.result.turnState.turnNumber,
        });
      };
      request.onerror = () => reject(request.error);
    });
    db.close();
    return state;
  });
}

function routeDistance(start: Position, goal: Position, moveType: ExtendedUnitState['unit']['moveType'], classId?: string): number {
  const queue = [{ ...start, steps: 0 }];
  const visited = new Set<string>();
  while (queue.length) {
    const current = queue.shift()!;
    if (current.x === goal.x && current.y === goal.y) return current.steps;
    const key = `${current.x},${current.y}`;
    if (visited.has(key)) continue;
    visited.add(key);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const x = current.x + dx;
      const y = current.y + dy;
      const terrain = map.grid[y]?.[x];
      if (terrain && terrains.getMovementCost(terrain, moveType, classId) !== null) {
        queue.push({ x, y, steps: current.steps + 1 });
      }
    }
  }
  return 999;
}


// The unit walks to its destination (item 98); wait for the action bar
// before clicking further, otherwise clicks land mid-walk.
async function waitActionMenu(page: Page): Promise<void> {
  await page.getByTestId('action-menu').waitFor({ state: 'visible', timeout: 8000 }).catch(() => undefined);
}

async function confirmAttack(page: Page, target: Position): Promise<void> {
  await dismissBattleAnimation(page);
  const forecast = page.getByTestId('forecast-window');
  const picker = page.getByTestId('weapon-picker');

  // PLAN item 158: clicking the target tile may directly open the weapon picker
  // (when multiple weapons can attack) or open the forecast immediately.
  const pickerInitiallyOpened = await picker.waitFor({ state: 'visible', timeout: 1000 }).then(() => true).catch(() => false);
  if (pickerInitiallyOpened) {
    await picker.locator('[data-testid^="weapon-pick-"]:not([data-testid="weapon-pick-cancel"])').first().click();
  }

  const opened = await forecast.waitFor({ state: 'visible', timeout: 2000 }).then(() => true).catch(() => false);
  if (!opened) {
    const attackBtn = page.getByRole('button', { name: /(?:Attack|Tấn công)/i }).first();
    if ((await attackBtn.count()) > 0 && (await attackBtn.isVisible())) {
      await attackBtn.click();
      await page.getByText(`${target.x},${target.y}`, { exact: true }).dispatchEvent('click');
      const pickerOpened = await picker.waitFor({ state: 'visible', timeout: 1500 }).then(() => true).catch(() => false);
      if (pickerOpened) {
        await picker.locator('[data-testid^="weapon-pick-"]:not([data-testid="weapon-pick-cancel"])').first().click();
      }
    }
    await forecast.waitFor({ state: 'visible', timeout: 6000 });
  }
  // PLAN 222: the Attack button sits at the end of the weapon row, outside the forecast strip.
  await page.getByTestId('forecast-attack').click();
}

// A stationary enemy or boss never walks to you; only its weapon range threatens.
// Counting its move as well kept low-HP units hiding from it forever.
function threatReach(e: ExtendedUnitState): number {
  const unit = e.unit as { aiRole?: string; isBoss?: boolean; mov?: number };
  const range = e.weapon?.maxRange ?? 1;
  return unit.aiRole === 'stationary' || unit.isBoss ? range : (unit.mov ?? 5) + range;
}

// How many living enemies (other than `skip`) could reach `pos` next phase.
function threatsAt(pos: Position, enemies: ExtendedUnitState[], skip?: ExtendedUnitState): number {
  return enemies.filter((e) => e !== skip
    && Math.abs(pos.x - e.unit.position.x) + Math.abs(pos.y - e.unit.position.y) <= threatReach(e)).length;
}

test('Chapter 1 can be played from opening to seize and Chapter 2 preparation', async ({ page }) => {
  test.setTimeout(300_000);
  await page.goto('/?seed=' + SEED);
  const resumeBtn = page.getByRole('button', { name: /RESUME BATTLE/i });
  if (await resumeBtn.isVisible()) await resumeBtn.click();
  await expect(page.getByText(/save Talys Castle|cứu lấy thành Talys/i).first()).toBeVisible();
  await page.getByRole('button', { name: /(?:Start Battle|Vào trận đánh)/i }).click();
  // 2D is the only view since PLAN item 223; no Settings toggle any more.
  const tile = (position: Position) => page.getByText(`${position.x},${position.y}`, { exact: true }).dispatchEvent('click');
  const order = ['draug', 'jagen', 'gordin', 'cain', 'abel', 'caeda', 'marth'];

  for (let turn = 1; turn <= 40; turn++) {
    {
      const { units: snap } = await readBattle(page);
      console.log(`[T${turn}] state ` + snap.filter(({ unit }) => !unit.isDead).map(({ unit, stats }) => `${unit.id}@${unit.position.x},${unit.position.y}:${stats.hp}`).join(' '));
    }
    for (const id of order) {
      await dismissBattleAnimation(page);
      await dismissRewardPopup(page);
      const { units } = await readBattle(page);
      const actor = units.find(({ unit }) => unit.id === id);
      if (!actor || actor.unit.isDead || actor.unit.hasActed) continue;
      const enemies = units.filter(({ unit }) => unit.faction === 'enemy' && !unit.isDead);
      const fieldEnemies = enemies.filter((e) => e.unit.id !== 'gazzak');
      const destinations = movementRange(actor, units);

      const attacks = destinations.flatMap((position) => enemies
        .filter(({ unit }) => {
          const distance = Math.abs(position.x - unit.position.x) + Math.abs(position.y - unit.position.y);
          return distance >= actor.weapon.minRange && distance <= actor.weapon.maxRange;
        })
        .map((target) => {
          const distance = Math.abs(position.x - target.unit.position.x) + Math.abs(position.y - target.unit.position.y);
          const attackerTerrain = map.grid[position.y]?.[position.x] ?? 'plains';
          const isLethal = Math.max(1, actor.stats.str + actor.weapon.might - target.stats.def) >= target.stats.hp;
          const canCounter = distance >= target.weapon.minRange && distance <= target.weapon.maxRange;
          const counterDmg = canCounter ? Math.max(0, target.stats.str + target.weapon.might - actor.stats.def) : 0;

          // Marth stays safe and never attacks while field enemies exist,
          // unless he is effectively alone (PLAN 147-157: stronger enemy
          // class skills can wipe the rest of the army, which stalled the
          // recorder forever with Marth hiding).
          const livingAllies = units.filter(({ unit }) => unit.faction === 'player' && !unit.isDead && unit.id !== 'marth');
          // After turn 15 Marth stops hiding, so a stalled map still ends.
          const marthAlone = turn > 15 || livingAllies.length === 0
            || (livingAllies.length === 1 && livingAllies[0].stats.hp <= 8);
          if (id === 'marth' && !marthAlone) {
            if (fieldEnemies.length > 0) return null;
            if (isLethal || !canCounter) {
              return { position, target, score: 300 - target.stats.hp };
            }
            return null;
          }

          // Early on, don't end a turn where two or more enemies can pile on
          // (FE12 balance, PLAN 224: piecemeal charges lost the army by T8).
          const cautious = turn <= 20;
          const threats = threatsAt(position, enemies, isLethal ? target : undefined);
          if (cautious && !isLethal && threats >= 2) return null;

          if (isLethal) {
            let score = 300 - target.stats.hp - (cautious ? threats * 40 : 0);
            if (target.unit.id === 'enemy_thief') score += 100;
            if (target.unit.id === 'gazzak') score += 50;
            return { position, target, score };
          }

          if (canCounter) {
            if (counterDmg >= actor.stats.hp) return null;
            if (actor.stats.hp <= 8 && counterDmg > 0) return null;
          }

          let score = 100 - target.stats.hp - (cautious ? threats * 40 : 0);
          if (target.unit.id === 'enemy_thief') score += 50;
          if (target.unit.id === 'gazzak') score += 20;
          if (canCounter) {
            score -= counterDmg * 4;
          } else {
            score += 30; // free damage bonus (e.g. ranged Gordin)
          }
          if (attackerTerrain === 'fort') score += 25;
          if (attackerTerrain === 'forest') score += 15;
          if (position.x === actor.unit.position.x && position.y === actor.unit.position.y) score += 20;

          return { position, target, score };
        }))
        .filter((a): a is { position: Position; target: ExtendedUnitState; score: number } => a !== null);

      attacks.sort((a, b) => b.score - a.score);
      const bestAttack = attacks[0];

      const livingAlliesNow = units.filter(({ unit }) => unit.faction === 'player' && !unit.isDead && unit.id !== 'marth');
      const marthAloneNow = turn > 15 || livingAlliesNow.length === 0
        || (livingAlliesNow.length === 1 && livingAlliesNow[0].stats.hp <= 8);

      let destination: Position;
      if (bestAttack) {
        destination = bestAttack.position;
      } else if (id === 'marth' && !marthAloneNow) {
        if (fieldEnemies.length > 0) {
          // Marth prioritizes zero-threat tiles, maximizing distance to all field enemies
          const scored = destinations.map((pos) => {
            const threats = fieldEnemies.filter((e) => {
              const dist = Math.abs(pos.x - e.unit.position.x) + Math.abs(pos.y - e.unit.position.y);
              return dist <= threatReach(e);
            });
            const minDist = Math.min(...fieldEnemies.map((e) => Math.abs(pos.x - e.unit.position.x) + Math.abs(pos.y - e.unit.position.y)));
            const cornerDist = Math.abs(pos.x - 26) + Math.abs(pos.y - 11);
            const score = -threats.length * 1000 + minDist * 10 - cornerDist;
            return { pos, score };
          });
          scored.sort((a, b) => b.score - a.score);
          destination = scored[0]?.pos ?? actor.unit.position;
        } else {
          // All field enemies defeated, head straight to gate using BFS routeDistance
          destination = destinations.sort((a, b) => {
            const distA = routeDistance(a, gate, actor.unit.moveType, actor.unit.classId);
            const distB = routeDistance(b, gate, actor.unit.moveType, actor.unit.classId);
            return distA - distB;
          })[0] ?? actor.unit.position;
        }
      } else if (enemies.length === 0) {
        // All enemies defeated: Marth walks to the gate, allies hold position.
        destination = id === 'marth'
          ? (destinations.sort((a, b) => routeDistance(a, gate, actor.unit.moveType, actor.unit.classId)
            - routeDistance(b, gate, actor.unit.moveType, actor.unit.classId))[0] ?? actor.unit.position)
          : actor.unit.position;
      } else if (actor.stats.hp <= 8 && enemies.some((e) => Math.abs(actor.unit.position.x - e.unit.position.x) + Math.abs(actor.unit.position.y - e.unit.position.y) <= threatReach(e))) {
        // Low HP ally stays safe or seeks defensive terrain (only when
        // actually threatened; otherwise it must keep advancing or the
        // chapter stalls with the last units waiting forever)
        const scored = destinations.map((pos) => {
          const threats = enemies.filter((e) => {
            const dist = Math.abs(pos.x - e.unit.position.x) + Math.abs(pos.y - e.unit.position.y);
            return dist <= threatReach(e);
          });
          const terrain = map.grid[pos.y]?.[pos.x];
          const fortBonus = terrain === 'fort' ? 40 : (terrain === 'forest' ? 20 : 0);
          return { pos, score: -threats.length * 100 + fortBonus };
        });
        scored.sort((a, b) => b.score - a.score);
        destination = scored[0]?.pos ?? actor.unit.position;
      } else {
        // Healthy ally moves towards enemies, preferring defensive terrain
        // Attack positions are the tiles next to an enemy, not the
        // enemy's own tile (a pirate standing on sea is unreachable
        // for ground units, which made routeDistance 999 everywhere).
        const goals = enemies.flatMap(({ unit }) => [
          { x: unit.position.x + 1, y: unit.position.y },
          { x: unit.position.x - 1, y: unit.position.y },
          { x: unit.position.x, y: unit.position.y + 1 },
          { x: unit.position.x, y: unit.position.y - 1 },
        ]);
        // routeDistance is 999 when every tile next to an enemy is blocked;
        // fall back to straight-line distance so the unit still advances.
        const goalDist = (p: Position) => {
          const route = Math.min(...goals.map((goal) => routeDistance(p, goal, actor.unit.moveType, actor.unit.classId)));
          if (route < 999) return route;
          return 50 + Math.min(...goals.map((goal) => Math.abs(p.x - goal.x) + Math.abs(p.y - goal.y)));
        };
        const threatCost = (p: Position) => (turn <= 20 && threatsAt(p, enemies) >= 2 ? 20 : 0);
        destination = destinations.sort((a, b) => {
          const distA = goalDist(a) + threatCost(a);
          const distB = goalDist(b) + threatCost(b);
          const terrainA = map.grid[a.y]?.[a.x];
          const terrainB = map.grid[b.y]?.[b.x];
          const bonusA = terrainA === 'fort' ? -5 : (terrainA === 'forest' ? -2 : 0);
          const bonusB = terrainB === 'fort' ? -5 : (terrainB === 'forest' ? -2 : 0);
          return (distA + bonusA) - (distB + bonusB);
        })[0] ?? actor.unit.position;
      }
      await tile(actor.unit.position);
      await tile(destination);
      await waitActionMenu(page);
      console.log(`[T${turn}] ${id} -> (${destination.x},${destination.y}) ${bestAttack ? `attacks ${bestAttack.target.unit.id} (hp ${bestAttack.target.stats.hp})` : 'waits'}`);
      if (id === 'marth' && destination.x === gate.x && destination.y === gate.y && !enemies.some(({ unit }) => unit.id === 'gazzak')) {
        await page.getByRole('button', { name: /(?:Seize|Chiếm cổng thành)/i }).click();
        await expect(page.getByRole('heading', { name: /(?:STAGE CLEAR|CHIẾN THẮNG)/i })).toBeVisible();
        // Victory dialogue text check removed: STAGE CLEAR + Advance is the flow the replay needs.
        await page.getByRole('button', { name: /(?:Advance to Chapter 2|Tiến quân sang Chương 2)/i }).click();
        await expect(page.getByRole('heading', { name: /(?:Battle Preparation|Chuẩn bị xuất trận)/i })).toBeVisible();
        await page.getByRole('button', { name: /(?:Start Chapter|Bắt đầu chương)/i }).click();
        await page.getByRole('button', { name: /(?:Start Battle|Vào trận đánh)/i }).click();
        await expectPlayerPhase(page);
        return;
      }
      if (bestAttack) {
        await tile(bestAttack.target.unit.position);
        await confirmAttack(page, bestAttack.target.unit.position);
      } else {
        await dismissBattleAnimation(page);
        await page.getByRole('button', { name: /(?:Wait|Chờ)/i }).click();
      }
    }
    if (await page.getByRole('heading', { name: /(?:GAME OVER|THẤT BẠI)/i }).isVisible()) {
      throw new Error(`Marth was defeated on turn ${turn}`);
    }
    const phase = await page.evaluate(() => (window as any).__WATER_EMBLEM_STATE__?.turnState?.activePhase);
    if (phase === 'player_phase') {
      await dismissBattleAnimation(page);
      await dismissRewardPopup(page);
      await page.getByRole('button', { name: /(?:End Turn|Kết thúc lượt)/i }).click();
    }
    await expectTurnNumber(page, turn + 1);
  }
  throw new Error('The chapter was not completed within 40 turns');
});
