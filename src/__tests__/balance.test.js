/**
 * L4 代理指標：無頭自對打，種子固定，結果可重現。
 * 合格區間與理由見 docs/acceptance.md「遊戲性」。
 * 地獄難度一局約 2.5 秒，不放進每次測試，改由 `npm run selfplay` 量測。
 */
import * as game from '../utils/gameUtils';
import { headToHead } from '../utils/selfplay';

const bot = {
  easy: game.getAIMoveEasy,
  medium: game.getAIMoveMedium,
  hard: game.getAIMoveHard,
};
const GAMES = 200;
const versus = (a, b) => headToHead(game, { a: bot[a], b: bot[b], games: GAMES });

test.each([
  ['medium', 'easy', 0.65],
  ['hard', 'medium', 0.85],
])('BAL-1 %s 對 %s 勝率夠高，難度分級有意義', (a, b, floor) => {
  expect(versus(a, b).aScore).toBeGreaterThan(floor);
});

test.each(['easy', 'medium', 'hard'])('BAL-2 %s 互打先後手公平（黑方得分 50±10%）', (level) => {
  const { blackScore } = versus(level, level);
  expect(blackScore).toBeGreaterThan(0.4);
  expect(blackScore).toBeLessThan(0.6);
});

test.each(['easy', 'medium', 'hard'])('BAL-3 %s 互打不重複、局長正常', (level) => {
  const { distinctLines, openingEntropy, plies } = versus(level, level);
  expect(distinctLines).toBeGreaterThan(0.9);
  expect(openingEntropy).toBeGreaterThan(4);
  expect(plies.median).toBeGreaterThanOrEqual(58);
});
