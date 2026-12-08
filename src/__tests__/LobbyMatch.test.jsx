import { render, screen } from '@testing-library/react';
import LobbyMatch from '../components/LobbyMatch';
import { fetchMe } from '../lobby/lobbyClient';
import { initializeBoard } from '../utils/gameUtils';

vi.mock('../lobby/lobbyClient', () => ({
  LOBBY_ORIGIN: 'https://lobby.example.test',
  describeError: (err) => String(err),
  fetchMe: vi.fn(),
  goToLobbyLogin: vi.fn(),
  lobbyLogout: vi.fn(),
  lobbySession: vi.fn().mockResolvedValue({ name: '玩家暱稱' }),
  resignMatch: vi.fn(),
  sendMove: vi.fn(),
  startMatch: vi.fn(),
}));

const me = (match) => ({ player: { name: '玩家暱稱' }, stats: { played: 3, wins: 2, losses: 1, draws: 0 }, match });

test('上一局已結束時，進入畫面是開局前預覽，不顯示舊結果', async () => {
  fetchMe.mockResolvedValue(me({ id: 'm1', status: 'finished', difficulty: 'easy', board: initializeBoard(), moves: [], result: { outcome: 'win' } }));
  render(<LobbyMatch />);
  expect(await screen.findByTestId('lobby-board-preview')).toHaveTextContent('尚未開局');
  expect(screen.queryByTestId('lobby-result-card')).not.toBeInTheDocument();
  expect(screen.queryByTestId('lobby-board')).not.toBeInTheDocument();
  expect(screen.getByTestId('lobby-new-game')).toHaveTextContent('開新局');
  expect(screen.queryByTestId('lobby-resign')).not.toBeInTheDocument();
});

test('進行中的對局重新進入時照常接續', async () => {
  fetchMe.mockResolvedValue(me({ id: 'm2', status: 'playing', difficulty: 'easy', board: initializeBoard(), moves: [] }));
  render(<LobbyMatch />);
  expect(await screen.findByTestId('lobby-board')).toHaveAttribute('data-match-status', 'playing');
  expect(screen.queryByTestId('lobby-board-preview')).not.toBeInTheDocument();
  expect(screen.getByTestId('lobby-resign')).toBeInTheDocument();
});
