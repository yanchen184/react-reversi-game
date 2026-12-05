/* eslint-disable testing-library/no-node-access -- 棋盤格與計分沒有可存取的角色，只能用 DOM 查詢 */
import { act, fireEvent, render, screen } from '@testing-library/react';
import Game from '../components/Game';
import * as utils from '../utils/gameUtils';
import { blackPasses, whitePasses } from '../testSupport/boards';

const standardBoard = utils.initializeBoard();

const cell = (square) =>
  document.querySelectorAll('.cell')[
    (Number(square[1]) - 1) * 8 + 'ABCDEFGH'.indexOf(square[0])
  ];
const play = (square) => fireEvent.click(cell(square));
// 逐個毫秒推進，讓 React 在計時器之間重繪
const advance = (ms) => {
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
  advance(499);
  expect(counts()).toEqual([4, 1]);
  advance(1);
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
  advance(1000);
  expect(screen.getByText('輪到黑方落子')).toBeInTheDocument();
});

test.each(['easy', 'medium', 'hard'])('PLAY-5 對 %s 電腦可玩到結算', (level) => {
  render(<Game />);
  choose(1, level);
  for (let turn = 0; turn < 200 && !document.querySelector('.game-result'); turn += 1) {
    const move = document.querySelector('.valid-move');
    if (move) fireEvent.click(move);
    advance(2500);
  }
  expect(document.querySelector('.game-result')).toHaveTextContent('遊戲結束');
  const [black, white] = counts();
  const expected = black === white ? '平局' : black > white ? '您（黑方）' : '電腦（白方）';
  expect(document.querySelector('.game-result')).toHaveTextContent(expected);
});

test.each(['medium', 'hell'])('PLAY-6 %s 電腦跳過後，玩家立刻落子仍可繼續對局', (level) => {
  startFrom(whitePasses);
  render(<Game />);
  choose(1, level);
  play('C1');
  const beforePass = counts();
  let passTime = 0;
  while (passTime < 3000 && String(counts()) === String(beforePass)) {
    advance(1);
    passTime += 1;
    play('C4');
  }
  expect(passTime).toBe(1000);
  const afterPlayer = counts();
  advance(5000);
  expect(counts()).not.toEqual(afterPlayer);
  expect(screen.getByText('輪到您落子（黑棋）')).toBeInTheDocument();
});

test('PLAY-7 雙人模式手動跳過後，對手快速落子，白方仍有自己的回合', () => {
  startFrom(whitePasses);
  render(<Game />);
  choose(0, 'pvp');
  play('C1');
  advance(200);
  skip();
  play('C4');
  advance(5000);
  expect(screen.getByText('輪到白方落子')).toBeInTheDocument();
  expect(cell('C3')).toHaveClass('valid-move');
});

test('PLAY-8 玩家手動跳過後，電腦只下一手', () => {
  startFrom(blackPasses);
  render(<Game />);
  advance(200);
  skip();
  advance(500);
  expect(cell('C4').firstChild).toHaveClass('white');
  const afterComputer = counts();
  advance(5000);
  expect(counts()).toEqual(afterComputer);
  expect(screen.getByText('輪到您落子（黑棋）')).toBeInTheDocument();
});

test('PLAY-9 等待跳過時重新開始，新局仍由黑方先手', () => {
  startFrom(blackPasses);
  render(<Game />);
  choose(0, 'pvp');
  advance(200);
  startFrom(standardBoard);
  fireEvent.click(screen.getByText('重新開始'));
  advance(5000);
  expect(counts()).toEqual([2, 2]);
  expect(screen.getByText('輪到黑方落子')).toBeInTheDocument();
});

test('PLAY-10 電腦思考時重新開始，新局不會多出電腦的棋', () => {
  render(<Game />);
  play('D3');
  advance(200);
  fireEvent.click(screen.getByText('重新開始'));
  advance(5000);
  expect(counts()).toEqual([2, 2]);
});

test('PLAY-11 從地獄難度切到雙人模式，不再顯示地獄警告與樣式；切回電腦模式恢復', () => {
  render(<Game />);
  choose(1, 'hell');
  expect(screen.getByText(/地獄模式：使用Minimax/)).toBeInTheDocument();
  expect(document.querySelector('.game-mode-display')).toHaveClass('hell-mode');

  choose(0, 'pvp');
  expect(screen.queryByText(/地獄模式：使用Minimax/)).not.toBeInTheDocument();
  expect(document.querySelector('.game-mode-display')).not.toHaveClass('hell-mode');
  expect(document.querySelector('.game-mode-display')).toHaveTextContent('雙人對戰');

  choose(0, 'ai');
  expect(screen.getByText(/地獄模式：使用Minimax/)).toBeInTheDocument();
  expect(screen.getByText('單人對戰電腦 [地獄級]')).toBeInTheDocument();
});

test('PLAY-12 雙人模式從地獄難度切過來後仍可輪流落子', () => {
  render(<Game />);
  choose(1, 'hell');
  choose(0, 'pvp');
  play('D3');
  advance(2000);
  expect(counts()).toEqual([4, 1]);
  expect(screen.getByText('輪到白方落子')).toBeInTheDocument();
  play('C3');
  expect(counts()).toEqual([3, 3]);
});
