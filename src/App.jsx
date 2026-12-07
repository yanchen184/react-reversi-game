import { useState } from 'react';
import './App.css';
import Game from './components/Game';
import LobbyMatch from './components/LobbyMatch';
import { REVERSI_API } from './lobby/lobbyClient';
import { version } from '../package.json';

// Get version from package.json
const GAME_VERSION = `v${version}`;

function App() {
  const lobbyEnabled = REVERSI_API !== '';
  // 模式記在網址 #lobby，從大廳登入頁回來時仍停在大廳帳號對戰
  const [mode, setModeState] = useState(() => (lobbyEnabled && window.location.hash === '#lobby' ? 'lobby' : 'local'));
  const setMode = (next) => {
    setModeState(next);
    window.history.replaceState(null, '', next === 'lobby' ? '#lobby' : window.location.pathname + window.location.search);
  };

  return (
    <div className="app">
      <header className="app-header">
        <h1 className="app-title">黑白棋</h1>
        <div className="app-version">{GAME_VERSION}</div>
      </header>
      
      {lobbyEnabled && (
        <nav className="mode-tabs" aria-label="遊戲模式">
          <button type="button" className={mode === 'local' ? 'active' : ''} aria-pressed={mode === 'local'} onClick={() => setMode('local')}>
            本機對戰
          </button>
          <button type="button" data-testid="mode-lobby" className={mode === 'lobby' ? 'active' : ''} aria-pressed={mode === 'lobby'} onClick={() => setMode('lobby')}>
            大廳帳號對戰
          </button>
        </nav>
      )}

      <div className="game-container">
        {lobbyEnabled && mode === 'lobby' ? <LobbyMatch /> : <Game />}
      </div>
      
      <footer className="app-footer">
        <p>&copy; 2025 黑白棋遊戲 | <a href="https://github.com/yanchen184/react-reversi-game" target="_blank" rel="noopener noreferrer">GitHub</a></p>
      </footer>
    </div>
  );
}

export default App;