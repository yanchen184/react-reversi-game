import * as game from '../utils/gameUtils';
import { parseBoard, whitePasses } from '../testSupport/boards';

const { BLACK, WHITE } = game;
const squares = (moves) => moves.map(({ row, col }) => 'ABCDEFGH'[col] + (row + 1)).sort();

const perft = (board, player, depth) => {
  if (depth === 0) return 1;
  const opponent = game.getOpponentColor(player);
  const moves = game.getValidMoves(board, player);
  if (moves.length === 0) {
    return game.isGameOver(board) ? 1 : perft(board, opponent, depth - 1);
  }
  return moves.reduce(
    (sum, { row, col }) => sum + perft(game.makeMove(board, row, col, player), opponent, depth - 1),
    0
  );
};

test('RULE-1 開局四子與黑方四個合法步', () => {
  const board = game.initializeBoard();
  expect(game.countPieces(board)).toEqual({ black: 2, white: 2 });
  expect([board[3][3], board[4][4], board[3][4], board[4][3]]).toEqual([WHITE, WHITE, BLACK, BLACK]);
  expect(squares(game.getValidMoves(board, BLACK))).toEqual(['C4', 'D3', 'E6', 'F5']);
});

test('RULE-2 走法總數與公開標準值相同', () => {
  const counts = [1, 2, 3, 4, 5, 6, 7].map((depth) => perft(game.initializeBoard(), BLACK, depth));
  expect(counts).toEqual([4, 12, 56, 244, 1396, 8200, 55092]);
}, 60000);

test('RULE-3 一手翻轉八個方向的所有被夾棋子，不跳過空格', () => {
  const board = parseBoard(`
    B..B..B. .W.W.W.. ..WWW... BWW.WWWB
    ..WWW... .W.W.W.. B..W..B. ...B....`);
  expect(game.countPieces(game.makeMove(board, 3, 3, BLACK))).toEqual({ black: 27, white: 0 });
  const gap = parseBoard(`
    BW.W.... ........ ........ ........
    ........ ........ ........ ........`);
  expect(game.isValidMove(gap, 0, 4, BLACK)).toBe(false);
});

test('RULE-4 不合法的落子不改變棋盤', () => {
  const board = game.initializeBoard();
  expect(game.makeMove(board, 0, 0, BLACK)).toBe(board);
  expect(game.makeMove(board, 3, 3, BLACK)).toBe(board);
});

test('RULE-5 只有一方無子可下時不結束', () => {
  const board = game.makeMove(whitePasses, 0, 2, BLACK);
  expect(game.getValidMoves(board, WHITE)).toEqual([]);
  expect(game.isGameOver(board)).toBe(false);
});

test('RULE-6 雙方無子可下即結束，多子者勝，同數平手', () => {
  const empty = '........ ........ ........ ........ ........ ........ ........';
  const end = (row) => {
    const board = parseBoard(`${row} ${empty}`);
    return [game.isGameOver(board), game.getGameResult(board)];
  };
  expect(end('BB.....W')).toEqual([true, BLACK]);
  expect(end('B.....WW')).toEqual([true, WHITE]);
  expect(end('B......W')).toEqual([true, 'tie']);
});

test('RULE-14 WOF 規則書範例：黑下 C4 翻 D4，白可下 C3、E3、C5', () => {
  const afterC4 = game.makeMove(game.initializeBoard(), 3, 2, BLACK);
  expect(afterC4[3][3]).toBe(BLACK);
  expect(game.countPieces(afterC4)).toEqual({ black: 4, white: 1 });
  expect(squares(game.getValidMoves(afterC4, WHITE))).toEqual(['C3', 'C5', 'E3']);
});
