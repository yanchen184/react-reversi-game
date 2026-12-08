import * as game from '../utils/gameUtils';
import { parseBoard } from '../testSupport/boards';

const { BLACK, WHITE } = game;
const levels = {
  easy: game.getAIMoveEasy,
  medium: game.getAIMoveMedium,
  hard: game.getAIMoveHard,
  hell: game.getAIMoveHell,
};

test.each(Object.keys(levels))('AI-1 %s 下合法步且不改動棋盤', (level) => {
  const board = game.makeMove(game.initializeBoard(), 2, 3, BLACK);
  const before = JSON.stringify(board);
  const move = levels[level](board, WHITE);
  expect(game.getValidMoves(board, WHITE)).toContainEqual(move);
  expect(JSON.stringify(board)).toBe(before);
});

test.each(Object.keys(levels))('AI-2 %s 無子可下時回傳 null', (level) => {
  const board = parseBoard(`
    BB...... ........ ........ ........
    ........ ........ ........ ........`);
  expect(levels[level](board, WHITE)).toBeNull();
});

test.each(['medium', 'hard'])('AI-3 %s 有角就下角', (level) => {
  const board = parseBoard(`
    ........ .B...... ..W..... ...BBB..
    ...WWB.. ....B... ........ ........`);
  expect(game.getValidMoves(board, WHITE).length).toBeGreaterThan(1);
  expect(levels[level](board, WHITE)).toEqual({ row: 0, col: 0 });
});

// 白下 A1 後黑回 B4，雙方皆無步，終局黑 7 : 白 3；白下 G4 才不會輸。
test.each(['hard', 'hell'])('AI-5 %s 不下一步就輸的角', (level) => {
  const board = parseBoard(`
    .BW..... ........ ........ ..WBBB..
    ........ ........ ........ ....B...`);
  const trap = game.makeMove(game.makeMove(board, 0, 0, WHITE), 3, 1, BLACK);
  expect(game.isGameOver(trap)).toBe(true);
  expect(game.getGameResult(trap)).toBe(BLACK);
  expect(levels[level](board, WHITE)).toEqual({ row: 3, col: 6 });
});
