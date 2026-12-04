import { loadGameUtils } from '../testSupport/loadGameUtils';
import { parseBoard } from '../testSupport/boards';

const game = loadGameUtils();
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
    .BW..... ........ ........ ..WBBB..
    ........ ........ ........ ........`);
  expect(game.getValidMoves(board, WHITE).length).toBeGreaterThan(1);
  expect(levels[level](board, WHITE)).toEqual({ row: 0, col: 0 });
});
