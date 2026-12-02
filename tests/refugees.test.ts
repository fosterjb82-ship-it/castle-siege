import { describe, expect, it } from 'vitest';
import { RULES, applyAction, pendingActors, tryAction, util } from '../src/engine';
import type { GameState } from '../src/engine';
import { act, afterSetup, toBlockade, turn } from './helpers';

/** Siege phase, Warlord to act, with Burn the Villages in the siege deck. */
function warlordWithCard(): GameState {
  const s = afterSetup();
  s.siegeDecks.warlord.push('burn_the_villages');
  return act(turn(toBlockade(s), 'lord'), { type: 'endTurn', actor: 'lord' });
}

const burn = { type: 'stratagem' as const, cardId: 'burn_the_villages', lane: 'N' as const };

describe('Burn the Villages (refugees)', () => {
  it('stops for the defenders to decide, then spends the Warlord action', () => {
    let s = applyAction(warlordWithCard(), burn);
    expect(s.step).toBe('refugeeDecision');
    expect(pendingActors(s)).toContain('lord');
    expect(s.siegeDecks.warlord).not.toContain('burn_the_villages');
    s = applyAction(s, { type: 'refugees', accept: true });
    expect(s.step).toBe('chooseCharacter'); // Warlord's response is over
  });

  it('opening the gates: +3 Population and +1 Food upkeep every round', () => {
    let s = warlordWithCard();
    const pop = s.population;
    const upkeep = util.foodUpkeep(s);
    s = applyAction(applyAction(s, burn), { type: 'refugees', accept: true });
    expect(s.population).toBe(pop + RULES.refugees.population);
    expect(util.foodUpkeep(s)).toBe(upkeep + RULES.refugees.foodUpkeep);
    expect(s.stats.refugees.accepted).toBe(1);
  });

  it('barring the gates: the Warlord gains Timber and Supplies', () => {
    let s = warlordWithCard();
    const { timber, supplies } = s.stock.warlord;
    s = applyAction(applyAction(s, burn), { type: 'refugees', accept: false });
    expect(s.stock.warlord.timber).toBe(timber + RULES.refugees.refuseGain.timber);
    expect(s.stock.warlord.supplies).toBe(supplies + RULES.refugees.refuseGain.supplies);
    expect(s.refugees).toBe(0);
  });

  it('is only playable during the Siege phase', () => {
    const s = act(turn(afterSetup(), 'lord'), { type: 'endTurn', actor: 'lord' });
    s.siegeDecks.warlord.push('burn_the_villages');
    expect(tryAction(s, burn).ok).toBe(false);
  });

  it('is a public event (not hidden like Night March)', () => {
    const s = applyAction(warlordWithCard(), burn);
    expect(s.log.some((l) => l.vis === 'all' && l.text.includes('burns the villages'))).toBe(true);
  });
});
