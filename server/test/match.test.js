// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { BLACK, EMPTY, WHITE, countPieces, getValidMoves } from '../../src/utils/gameUtils.js';
import { EMPTY_STATS, MatchError, newMatch, playerMove, recordResult, resign } from '../src/match.js';

const emptyBoard = () => Array.from({ length: 8 }, () => Array(8).fill(EMPTY));

function boardWith(pieces) {
  const board = emptyBoard();
  for (const [row, col, color] of pieces) board[row][col] = color;
  return board;
}

/** 玩家每步下第一個合法位置，直到終局。 */
function playOut(difficulty) {
  let match = newMatch({ id: 'm1', difficulty, now: 0 });
  let turns = 0;
  while (match.status === 'playing') {
    const [move] = getValidMoves(match.board, BLACK);
    match = playerMove(match, move, ++turns);
    expect(turns).toBeLessThan(64);
  }
  return match;
}

describe('對局', () => {
  it('開局：標準四子、玩家執黑先手', () => {
    const match = newMatch({ id: 'm1', difficulty: 'easy', now: 1 });
    expect(countPieces(match.board)).toEqual({ black: 2, white: 2 });
    expect(match).toMatchObject({ turn: BLACK, status: 'playing', moves: [], result: null });
  });

  it('沒有的難度拒絕', () => {
    expect(() => newMatch({ id: 'm1', difficulty: 'god', now: 0 })).toThrow(new MatchError(400, '沒有這個難度'));
  });

  it.each(['easy', 'medium'])('對 %s 電腦打到終局，結果與盤面一致', (difficulty) => {
    const match = playOut(difficulty);
    const { black, white } = countPieces(match.board);
    expect(match.status).toBe('finished');
    expect(match.turn).toBeNull();
    expect(match.result).toMatchObject({ black, white, resigned: false });
    const expected = black > white ? 'win' : black < white ? 'loss' : 'draw';
    expect(match.result.outcome).toBe(expected);
    expect(match.moves.filter((move) => move.by === WHITE && !move.pass).length).toBeGreaterThan(0);
  });

  it('不合法的落子拒絕，盤面不變', () => {
    const match = newMatch({ id: 'm1', difficulty: 'easy', now: 0 });
    expect(() => playerMove(match, { row: 0, col: 0 }, 1)).toThrow(new MatchError(400, '這裡不能落子'));
    expect(() => playerMove(match, { row: 8, col: 0 }, 1)).toThrow(new MatchError(400, '落子位置無效'));
    expect(() => playerMove(match, { row: '2', col: 3 }, 1)).toThrow(new MatchError(400, '落子位置無效'));
    expect(countPieces(match.board)).toEqual({ black: 2, white: 2 });
  });

  it('電腦無步可下時自動跳過，輪回玩家', () => {
    const match = { ...newMatch({ id: 'm1', difficulty: 'easy', now: 0 }), board: boardWith([[0, 0, BLACK], [0, 1, WHITE], [2, 0, BLACK], [2, 1, WHITE]]) };
    const next = playerMove(match, { row: 0, col: 2 }, 1);
    expect(next.status).toBe('playing');
    expect(next.turn).toBe(BLACK);
    expect(next.moves).toEqual([{ by: BLACK, row: 0, col: 2 }, { by: WHITE, pass: true }]);
  });

  it('吃光對手即終局', () => {
    const match = { ...newMatch({ id: 'm1', difficulty: 'easy', now: 0 }), board: boardWith([[0, 0, BLACK], [0, 1, WHITE]]) };
    const next = playerMove(match, { row: 0, col: 2 }, 5);
    expect(next).toMatchObject({ status: 'finished', endedAt: 5, result: { winner: BLACK, outcome: 'win', black: 3, white: 0 } });
    expect(() => playerMove(next, { row: 0, col: 3 }, 6)).toThrow(new MatchError(409, '這局已經結束'));
  });

  it('認輸算電腦獲勝，結束後不能再認輸', () => {
    const resigned = resign(newMatch({ id: 'm1', difficulty: 'easy', now: 0 }), 3);
    expect(resigned.result).toMatchObject({ winner: WHITE, outcome: 'loss', resigned: true });
    expect(() => resign(resigned, 4)).toThrow(new MatchError(409, '這局已經結束'));
  });

  it('戰績依結果累計，不改原物件', () => {
    const stats = recordResult(recordResult(EMPTY_STATS, { outcome: 'win' }), { outcome: 'draw' });
    expect(stats).toEqual({ played: 2, wins: 1, losses: 0, draws: 1 });
    expect(EMPTY_STATS).toEqual({ played: 0, wins: 0, losses: 0, draws: 0 });
  });
});
