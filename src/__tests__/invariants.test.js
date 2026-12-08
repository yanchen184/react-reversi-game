import * as game from '../utils/gameUtils';
import { createRng } from '../utils/rng';
import { playGame } from '../utils/selfplay';
import { parseBoard } from '../testSupport/boards';

const { BLACK, WHITE } = game;
const N = 8;
const randomBot = (board, color, rng) => game.getAIMoveEasy(board, color, rng);

// 正方形的 8 種對稱（旋轉 × 鏡射）
const TRANSFORMS = [
  (r, c) => [r, c],
  (r, c) => [c, N - 1 - r],
  (r, c) => [N - 1 - r, N - 1 - c],
  (r, c) => [N - 1 - c, r],
  (r, c) => [r, N - 1 - c],
  (r, c) => [N - 1 - r, c],
  (r, c) => [c, r],
  (r, c) => [N - 1 - c, N - 1 - r],
];
const transformBoard = (board, t) => {
  const out = Array.from({ length: N }, () => Array(N).fill(null));
  board.forEach((row, r) => row.forEach((v, c) => {
    const [r2, c2] = t(r, c);
    out[r2][c2] = v;
  }));
  return out;
};
const keys = (moves) => moves.map(({ row, col }) => `${row},${col}`).sort();

/** 隨機下 count 局，收集途中每個盤面與輪到誰。 */
const samplePositions = (count, seed) => {
  const positions = [];
  for (let i = 0; i < count; i += 1) {
    const { moves } = playGame(game, { black: randomBot, white: randomBot, seed: seed + i });
    let board = game.initializeBoard();
    for (const move of moves) {
      positions.push({ board, turn: move.by });
      if (!move.pass) board = game.makeMove(board, move.row, move.col, move.by);
    }
  }
  return positions;
};

const positions = samplePositions(60, 7);

describe('L1 不變量', () => {
  test('INV-1 對稱：盤面旋轉／鏡射後，合法步跟著旋轉／鏡射', () => {
    for (const { board, turn } of positions.filter((_, i) => i % 7 === 0)) {
      const moves = game.getValidMoves(board, turn);
      for (const t of TRANSFORMS) {
        const expected = keys(moves.map(({ row, col }) => { const [r, c] = t(row, col); return { row: r, col: c }; }));
        expect(keys(game.getValidMoves(transformBoard(board, t), turn))).toEqual(expected);
      }
    }
  });

  test('INV-2 守恆：每手多一子、只翻對手的子、至少翻一子、不改原盤', () => {
    for (const { board, turn } of positions) {
      const snapshot = JSON.stringify(board);
      const before = game.countPieces(board);
      for (const { row, col } of game.getValidMoves(board, turn)) {
        const after = game.countPieces(game.makeMove(board, row, col, turn));
        const opp = game.getOpponentColor(turn);
        const flipped = before[opp] - after[opp];
        expect(flipped).toBeGreaterThanOrEqual(1);
        expect(after[turn]).toBe(before[turn] + flipped + 1);
      }
      expect(JSON.stringify(board)).toBe(snapshot);
    }
  });

  test('INV-3 翻子精確：被翻的子都夾在新子與最近的己方子之間', () => {
    for (const { board, turn } of positions.filter((_, i) => i % 3 === 0)) {
      for (const { row, col } of game.getValidMoves(board, turn)) {
        const next = game.makeMove(board, row, col, turn);
        const expected = new Set();
        for (let dr = -1; dr <= 1; dr += 1) {
          for (let dc = -1; dc <= 1; dc += 1) {
            if (dr === 0 && dc === 0) continue;
            const line = [];
            let r = row + dr;
            let c = col + dc;
            while (r >= 0 && r < N && c >= 0 && c < N && board[r][c] === game.getOpponentColor(turn)) {
              line.push(`${r},${c}`);
              r += dr;
              c += dc;
            }
            if (line.length && r >= 0 && r < N && c >= 0 && c < N && board[r][c] === turn) line.forEach((k) => expected.add(k));
          }
        }
        const actual = new Set();
        board.forEach((rowCells, r) => rowCells.forEach((v, c) => {
          if (v && v !== next[r][c]) actual.add(`${r},${c}`);
        }));
        expect([...actual].sort()).toEqual([...expected].sort());
      }
    }
  });

  test('INV-4 決定性：同一個種子，四種難度下出同一局', () => {
    for (const level of ['easy', 'medium', 'hard']) {
      const fn = { easy: game.getAIMoveEasy, medium: game.getAIMoveMedium, hard: game.getAIMoveHard }[level];
      const bot = (b, c, r) => fn(b, c, r);
      const a = playGame(game, { black: bot, white: randomBot, seed: 42 });
      const b = playGame(game, { black: bot, white: randomBot, seed: 42 });
      expect(b.moves).toEqual(a.moves);
    }
    const rngA = createRng(3);
    const rngB = createRng(3);
    const board = game.makeMove(game.initializeBoard(), 2, 3, BLACK);
    expect(game.getAIMoveHell(board, WHITE, rngA)).toEqual(game.getAIMoveHell(board, WHITE, rngB));
  });

  test('INV-5 完整對局：最多 60 手、子數 = 4 + 手數、不會連兩次跳過還沒結束', () => {
    for (let seed = 100; seed < 400; seed += 1) {
      const result = playGame(game, { black: randomBot, white: randomBot, seed });
      expect(result.plies).toBeLessThanOrEqual(60);
      expect(result.black + result.white).toBe(4 + result.plies);
      result.moves.forEach((m, i) => {
        if (m.pass) expect(result.moves[i + 1]?.pass).not.toBe(true);
      });
    }
  });
});

describe('L3 規則矩陣（對照 WOF 規則書）', () => {
  const empty7 = '........ ........ ........ ........ ........ ........ ........';
  test.each([
    ['RULE-7 不跨行換列：行尾不接到下一行頭', `.......W B....... ${'........ '.repeat(6)}`, [0, 6], BLACK, false],
    ['RULE-8 中間有空格不成夾', `B.W..... ${empty7}`, [0, 3], BLACK, false],
    ['RULE-9 已有子的格子不能下', `BWB..... ${empty7}`, [0, 1], BLACK, false],
    ['RULE-10 只要有一個方向成夾就合法', `BW...... ${empty7}`, [0, 2], BLACK, true],
  ])('%s', (_name, text, [row, col], player, legal) => {
    expect(game.isValidMove(parseBoard(text), row, col, player)).toBe(legal);
  });

  test('RULE-11 只翻到最近的己方子為止，不越過', () => {
    const board = parseBoard(`.WBWWB.. ${empty7}`);
    const next = game.makeMove(board, 0, 0, BLACK);
    expect(next[0].join(',')).toBe(['black', 'black', 'black', 'white', 'white', 'black', null, null].join(','));
  });

  test('RULE-12 棋盤下滿即結束，32 比 32 平手', () => {
    const row = 'BBBBWWWW';
    const board = parseBoard(Array(8).fill(row).join(' '));
    expect(game.isGameOver(board)).toBe(true);
    expect(game.getGameResult(board)).toBe('tie');
  });

  test('RULE-13 一方被吃光即結束，還有空格也算', () => {
    const board = parseBoard(`BBB..... BB...... ${'........ '.repeat(6)}`);
    expect(game.isGameOver(board)).toBe(true);
    expect(game.getGameResult(board)).toBe(BLACK);
  });
});

describe('地獄難度終局判斷', () => {
  // 窮舉剩下的步，回傳 color 方在最佳對弈下的子差。
  const solve = (board, color) => {
    if (game.isGameOver(board)) {
      const { black, white } = game.countPieces(board);
      return color === BLACK ? black - white : white - black;
    }
    const moves = game.getValidMoves(board, color);
    const opp = game.getOpponentColor(color);
    if (moves.length === 0) return -solve(board, opp);
    return Math.max(...moves.map(({ row, col }) => -solve(game.makeMove(board, row, col, color), opp)));
  };
  const outcome = (diff) => Math.sign(diff);

  test('AI-4 剩 4 格以內，地獄難度的選擇保證拿到最好的勝負結果', () => {
    const endgames = positions.filter(({ board, turn }) => {
      const { black, white } = game.countPieces(board);
      return 64 - black - white <= 4 && game.getValidMoves(board, turn).length > 1;
    }).slice(0, 80);
    expect(endgames.length).toBeGreaterThan(20);
    for (const { board, turn } of endgames) {
      const opp = game.getOpponentColor(turn);
      const best = solve(board, turn);
      const move = game.getAIMoveHell(board, turn);
      const got = -solve(game.makeMove(board, move.row, move.col, turn), opp);
      expect(outcome(got)).toBe(outcome(best));
    }
  });
});
