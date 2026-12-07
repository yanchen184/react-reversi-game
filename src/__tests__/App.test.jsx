import { fireEvent, render, screen } from '@testing-library/react';
import App from '../App';

vi.mock('../lobby/lobbyClient', () => ({ REVERSI_API: 'https://reversi.example.test' }));
vi.mock('../components/LobbyMatch', () => ({ default: () => <div data-testid="lobby-match" /> }));
vi.mock('../components/Game', () => ({ default: () => <div data-testid="local-game" /> }));

const openAt = (hash) => {
  window.history.replaceState(null, '', `/${hash}`);
  render(<App />);
};

test('網站根目錄預設大廳帳號對戰', () => {
  openAt('');
  expect(screen.getByTestId('lobby-match')).toBeInTheDocument();
  expect(screen.getByTestId('mode-lobby')).toHaveAttribute('aria-pressed', 'true');
});

test('#local 開啟本機對戰', () => {
  openAt('#local');
  expect(screen.getByTestId('local-game')).toBeInTheDocument();
});

test('切換模式時同步網址', () => {
  openAt('');
  fireEvent.click(screen.getByTestId('mode-local'));
  expect(window.location.hash).toBe('#local');
  expect(screen.getByTestId('local-game')).toBeInTheDocument();
  fireEvent.click(screen.getByTestId('mode-lobby'));
  expect(window.location.hash).toBe('');
  expect(screen.getByTestId('lobby-match')).toBeInTheDocument();
});
