/**
 * 大廳帳號對電腦的對局：盤面與勝負只由服務端決定。玩家固定執黑先手，電腦執白。
 * 規則與電腦走法沿用 src/utils/gameUtils.js，與本機模式一致。
 */
import {
  BLACK,
  BOARD_SIZE,
  WHITE,
  countPieces,
  getAIMoveEasy,
  getAIMoveHard,
  getAIMoveHell,
  getAIMoveMedium,
  getGameResult,
  getValidMoves,
  initializeBoard,
  isGameOver,
  isValidMove,
  makeMove,
} from '../../src/utils/gameUtils.js';

export const PLAYER_COLOR = BLACK;
export const AI_COLOR = WHITE;

const AI_MOVES = { easy: getAIMoveEasy, medium: getAIMoveMedium, hard: getAIMoveHard, hell: getAIMoveHell };
export const DIFFICULTIES = Object.keys(AI_MOVES);

export class MatchError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'MatchError';
    this.status = status;
  }
}

export const EMPTY_STATS = Object.freeze({ played: 0, wins: 0, losses: 0, draws: 0 });

export function newMatch({ id, difficulty, now }) {
  if (!DIFFICULTIES.includes(difficulty)) throw new MatchError(400, '沒有這個難度');
  return { id, difficulty, board: initializeBoard(), turn: PLAYER_COLOR, status: 'playing', moves: [], result: null, startedAt: now, endedAt: null };
}

function finish(match, now, resigned = false) {
  const { black, white } = countPieces(match.board);
  const winner = resigned ? AI_COLOR : getGameResult(match.board);
  const outcome = winner === 'tie' ? 'draw' : winner === PLAYER_COLOR ? 'win' : 'loss';
  return { ...match, turn: null, status: 'finished', result: { winner, outcome, black, white, resigned }, endedAt: now };
}

/** 電腦回應與自動跳過，直到輪到玩家且玩家有步可下，或對局結束。 */
function advance(match, now) {
  let current = match;
  for (;;) {
    if (isGameOver(current.board)) return finish(current, now);
    const moves = getValidMoves(current.board, current.turn);
    if (current.turn === PLAYER_COLOR && moves.length > 0) return current;
    if (moves.length === 0) {
      current = { ...current, turn: current.turn === PLAYER_COLOR ? AI_COLOR : PLAYER_COLOR, moves: [...current.moves, { by: current.turn, pass: true }] };
      continue;
    }
    const move = AI_MOVES[current.difficulty](current.board, AI_COLOR);
    current = {
      ...current,
      board: makeMove(current.board, move.row, move.col, AI_COLOR),
      turn: PLAYER_COLOR,
      moves: [...current.moves, { by: AI_COLOR, row: move.row, col: move.col }],
    };
  }
}

const isCoordinate = (value) => Number.isInteger(value) && value >= 0 && value < BOARD_SIZE;

export function playerMove(match, { row, col }, now) {
  if (match.status !== 'playing') throw new MatchError(409, '這局已經結束');
  if (!isCoordinate(row) || !isCoordinate(col)) throw new MatchError(400, '落子位置無效');
  if (match.turn !== PLAYER_COLOR || !isValidMove(match.board, row, col, PLAYER_COLOR)) throw new MatchError(400, '這裡不能落子');
  const moved = {
    ...match,
    board: makeMove(match.board, row, col, PLAYER_COLOR),
    turn: AI_COLOR,
    moves: [...match.moves, { by: PLAYER_COLOR, row, col }],
  };
  return advance(moved, now);
}

export function resign(match, now) {
  if (match.status !== 'playing') throw new MatchError(409, '這局已經結束');
  return finish(match, now, true);
}

export function recordResult(stats, result) {
  const key = { win: 'wins', loss: 'losses', draw: 'draws' }[result.outcome];
  return { ...stats, played: stats.played + 1, [key]: stats[key] + 1 };
}
