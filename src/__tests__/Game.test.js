import { act, fireEvent, render, screen } from '@testing-library/react';
import Game from '../components/Game';
import * as utils from '../utils/gameUtils';
import { blackPasses, whitePasses } from '../testSupport/boards';

jest.mock('../utils/gameUtils', () =>
  require('../testSupport/loadGameUtils').loadGameUtils()
);

const standardBoard = utils.initializeBoard();

const cell = (square) =>
  document.querySelectorAll('.cell')[
    (Number(square[1]) - 1) * 8 + 'ABCDEFGH'.indexOf(square[0])
  ];
const play = (square) => fireEvent.click(cell(square));
// 逐個毫秒推進，讓 React 在計時器之間重繪
const wait = (ms) => {
  for (let i = 0; i < ms; i += 1) act(() => { jest.advanceTimersByTime(1); });
};
const counts = () =>
  [...document.querySelectorAll('.player-count')].map((node) => Number(node.textContent));
const choose = (index, value) =>
  fireEvent.change(screen.getAllByRole('combobox')[index], { target: { value } });
const startFrom = (board) => utils.initializeBoard.mockImplementation(() => board);
const skip = () => fireEvent.click(screen.getByText('無法落子，跳過回合'));

beforeEach(() => {
  jest.useFakeTimers();
  jest.spyOn(utils, 'initializeBoard');
  jest.spyOn(Math, 'random').mockReturnValue(0);
  startFrom(standardBoard);
});

afterEach(() => {
  jest.useRealTimers();
});

test('PLAY-1 預設為玩家執黑對中等電腦，電腦 0.5 秒後回手', () => {
  render(<Game />);
  expect(screen.getByText('單人對戰電腦 [中等]')).toBeInTheDocument();
  play('D3');
  expect(counts()).toEqual([4, 1]);
  wait(499);
  expect(counts()).toEqual([4, 1]);
  wait(1);
  expect(counts()).toEqual([3, 3]);
  expect(screen.getByText('輪到您落子（黑棋）')).toBeInTheDocument();
});

test('PLAY-2 電腦思考時與不合法位置都不能落子', () => {
  render(<Game />);
  play('A1');
  expect(counts()).toEqual([2, 2]);
  play('D3');
  play('C3');
  expect(counts()).toEqual([4, 1]);
});

test('PLAY-3 雙人模式輪流落子，重新開始回到開局', () => {
  render(<Game />);
  choose(0, 'pvp');
  play('D3');
  play('C3');
  expect(counts()).toEqual([3, 3]);
  expect(screen.getByText('輪到黑方落子')).toBeInTheDocument();
  fireEvent.click(screen.getByText('重新開始'));
  expect(counts()).toEqual([2, 2]);
});

test('PLAY-4 無子可下時 1 秒後自動輪到對方', () => {
  startFrom(whitePasses);
  render(<Game />);
  choose(0, 'pvp');
  play('C1');
  expect(screen.getByText('沒有可以落子的位置，輪到對方。')).toBeInTheDocument();
  wait(1000);
  expect(screen.getByText('輪到黑方落子')).toBeInTheDocument();
});

test.each(['easy', 'medium', 'hard'])('PLAY-5 對 %s 電腦可玩到結算', (level) => {
  render(<Game />);
  choose(1, level);
  for (let turn = 0; turn < 200 && !document.querySelector('.game-result'); turn += 1) {
    const move = document.querySelector('.valid-move');
    if (move) fireEvent.click(move);
    wait(2500);
  }
  expect(document.querySelector('.game-result')).toHaveTextContent('遊戲結束');
  const [black, white] = counts();
  const expected = black === white ? '平局' : black > white ? '您（黑方）' : '電腦（白方）';
  expect(document.querySelector('.game-result')).toHaveTextContent(expected);
});

test('PLAY-G1 缺口：電腦跳過後玩家立刻落子，棋局卡死到重新開始', () => {
  startFrom(whitePasses);
  render(<Game />);
  play('C1');
  wait(600);
  play('C4');
  const stuck = counts();
  wait(10000);
  expect(counts()).toEqual(stuck);
  expect(screen.getByText('輪到您落子（黑棋）')).toBeInTheDocument();
  const moves = document.querySelectorAll('.valid-move');
  expect(moves.length).toBeGreaterThan(0);
  moves.forEach((move) => fireEvent.click(move));
  expect(counts()).toEqual(stuck);
  fireEvent.click(screen.getByText('重新開始'));
  play('C1');
  expect(counts()).not.toEqual(stuck);
});

test('PLAY-G2 缺口：雙人模式手動跳過後，對手快速落子會讓白方少一手', () => {
  startFrom(whitePasses);
  render(<Game />);
  choose(0, 'pvp');
  play('C1');
  wait(200);
  skip();
  play('C4');
  expect(screen.getByText('沒有可以落子的位置，輪到對方。')).toBeInTheDocument();
  expect(cell('C3')).toHaveClass('valid-move');
  wait(800);
  expect(screen.getByText('輪到黑方落子')).toBeInTheDocument();
});

test('PLAY-G3 缺口：玩家手動跳過後，電腦連下兩手', () => {
  startFrom(blackPasses);
  render(<Game />);
  wait(200);
  skip();
  wait(500);
  expect(cell('C4').firstChild).toHaveClass('white');
  expect(document.querySelectorAll('.valid-move').length).toBeGreaterThan(0);
  wait(800);
  expect(cell('C6').firstChild).toHaveClass('white');
});

test('PLAY-G4 缺口：等待跳過時重新開始，新局變成白方先手', () => {
  startFrom(blackPasses);
  render(<Game />);
  choose(0, 'pvp');
  wait(200);
  startFrom(standardBoard);
  fireEvent.click(screen.getByText('重新開始'));
  expect(screen.getByText('輪到黑方落子')).toBeInTheDocument();
  wait(1000);
  expect(counts()).toEqual([2, 2]);
  expect(screen.getByText('輪到白方落子')).toBeInTheDocument();
});

test('PLAY-G5 缺口：從地獄難度切到雙人模式，仍顯示地獄警告', () => {
  render(<Game />);
  choose(1, 'hell');
  choose(0, 'pvp');
  expect(screen.getByText(/地獄模式：使用Minimax/)).toBeInTheDocument();
});
