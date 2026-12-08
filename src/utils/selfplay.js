/**
 * 無頭自對打：兩個電腦對手照真實規則下完整局，回傳每手紀錄與結果。
 * 規則全部呼叫 gameUtils 本體，不另寫一份。
 */
import { createRng } from './rng.js';

/**
 * @param {object} engine gameUtils 模組（可換成舊版做基準比較）
 * @param {{ black: Function, white: Function, seed: number }} options
 */
export function playGame(engine, { black, white, seed }) {
  const rng = createRng(seed);
  const bots = { [engine.BLACK]: black, [engine.WHITE]: white };
  let board = engine.initializeBoard();
  let turn = engine.BLACK;
  const moves = [];
  let passes = 0;
  while (!engine.isGameOver(board)) {
    const legal = engine.getValidMoves(board, turn);
    if (legal.length === 0) {
      passes += 1;
      moves.push({ by: turn, pass: true });
    } else {
      const move = bots[turn](board, turn, rng);
      if (!legal.some((m) => m.row === move.row && m.col === move.col)) {
        throw new Error(`非法落子 ${turn} ${move.row},${move.col}`);
      }
      board = engine.makeMove(board, move.row, move.col, turn);
      moves.push({ by: turn, row: move.row, col: move.col });
    }
    turn = engine.getOpponentColor(turn);
  }
  const { black: b, white: w } = engine.countPieces(board);
  return { winner: engine.getGameResult(board), black: b, white: w, plies: moves.length - passes, passes, moves };
}

const quantile = (sorted, q) => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];

/** Shannon entropy（bits）。 */
export function entropy(counts) {
  const total = counts.reduce((a, b) => a + b, 0);
  return counts.reduce((h, c) => (c === 0 ? h : h - (c / total) * Math.log2(c / total)), 0);
}

/**
 * A 對 B 下 games 局，兩邊輪流執黑，回傳 A 的勝率與局長分布。
 * @param {object} engine
 * @param {{ a: Function, b: Function, games: number, seed?: number }} options
 */
export function headToHead(engine, { a, b, games, seed = 1 }) {
  let aWins = 0;
  let draws = 0;
  let blackWins = 0;
  const plies = [];
  const margins = [];
  const openings = new Map();
  const lines = new Set();
  for (let i = 0; i < games; i += 1) {
    const aIsBlack = i % 2 === 0;
    const game = playGame(engine, { black: aIsBlack ? a : b, white: aIsBlack ? b : a, seed: seed + i });
    const aColor = aIsBlack ? engine.BLACK : engine.WHITE;
    if (game.winner === 'tie') draws += 1;
    else if (game.winner === aColor) aWins += 1;
    if (game.winner === engine.BLACK) blackWins += 1;
    plies.push(game.plies);
    margins.push(Math.abs(game.black - game.white));
    const firstFour = game.moves.slice(0, 4).map((m) => (m.pass ? 'P' : `${m.row}${m.col}`)).join('-');
    openings.set(firstFour, (openings.get(firstFour) || 0) + 1);
    lines.add(game.moves.map((m) => (m.pass ? 'P' : `${m.row}${m.col}`)).join(''));
  }
  const sortedPlies = [...plies].sort((x, y) => x - y);
  const sortedMargins = [...margins].sort((x, y) => x - y);
  return {
    games,
    aScore: (aWins + draws / 2) / games,
    aWins,
    draws,
    blackScore: (blackWins + draws / 2) / games,
    plies: { min: sortedPlies[0], p10: quantile(sortedPlies, 0.1), median: quantile(sortedPlies, 0.5), p90: quantile(sortedPlies, 0.9), max: sortedPlies.at(-1) },
    margin: { median: quantile(sortedMargins, 0.5), p90: quantile(sortedMargins, 0.9) },
    openingEntropy: entropy([...openings.values()]),
    distinctLines: lines.size / games,
  };
}
