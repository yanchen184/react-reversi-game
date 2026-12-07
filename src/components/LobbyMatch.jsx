import { useCallback, useEffect, useState } from 'react';
import Board from './Board';
import { BLACK, countPieces, getValidMoves } from '../utils/gameUtils';
import {
  describeError,
  fetchMe,
  goToLobbyLogin,
  lobbyLogout,
  lobbySession,
  resignMatch,
  sendMove,
  startMatch,
} from '../lobby/lobbyClient';
import './LobbyMatch.css';

const DIFFICULTY_LABELS = { easy: '簡單', medium: '中等', hard: '困難', hell: '地獄' };
const OUTCOME_LABELS = { win: '你贏了', loss: '電腦獲勝', draw: '平手' };

/** 以遊戲王大廳帳號對電腦：盤面、勝負與戰績都由服務端決定，名稱固定為大廳暱稱。 */
const LobbyMatch = () => {
  const [status, setStatus] = useState('loading');
  const [data, setData] = useState(null);
  const [difficulty, setDifficulty] = useState('easy');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const user = await lobbySession();
      if (!user) {
        setData(null);
        setStatus('signed-out');
        return;
      }
      setData(await fetchMe());
      setStatus('signed-in');
    } catch (err) {
      setError(describeError(err));
      setStatus('unavailable');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const run = async (action) => {
    setBusy(true);
    setError(null);
    try {
      setData(await action());
    } catch (err) {
      setError(describeError(err));
    } finally {
      setBusy(false);
    }
  };

  const logout = async () => {
    setBusy(true);
    try {
      await lobbyLogout();
      setData(null);
      setStatus('signed-out');
    } catch (err) {
      setError(describeError(err));
    } finally {
      setBusy(false);
    }
  };

  const login = () => goToLobbyLogin().catch((err) => setError(describeError(err)));

  const match = data?.match;
  const playing = match?.status === 'playing';
  const validMoves = playing && !busy ? getValidMoves(match.board, BLACK) : [];
  const pieces = match ? countPieces(match.board) : null;

  return (
    <section className="lobby-match" data-testid="lobby-match" data-status={status}>
      {status === 'loading' && <p className="lobby-note">正在確認大廳登入狀態…</p>}

      {status === 'signed-out' && (
        <div className="lobby-card">
          <p>用遊戲王大廳帳號登入後，對局和戰績會存在伺服器，換裝置也能接著下。</p>
          <button type="button" className="lobby-primary" data-testid="lobby-login-button" onClick={login}>
            登入遊戲王大廳
          </button>
        </div>
      )}

      {status === 'unavailable' && (
        <div className="lobby-card">
          <button type="button" className="lobby-primary" onClick={load}>重新連線</button>
        </div>
      )}

      {status === 'signed-in' && data && (
        <>
          <div className="lobby-card lobby-player">
            <label className="lobby-field">
              玩家名稱
              <input data-testid="lobby-player-name" value={data.player.name} readOnly aria-readonly="true" />
            </label>
            <p className="lobby-stats" data-testid="lobby-stats">
              戰績：{data.stats.played} 局 {data.stats.wins} 勝 {data.stats.losses} 敗 {data.stats.draws} 和
            </p>
            <button type="button" className="lobby-secondary" data-testid="lobby-logout-button" onClick={logout} disabled={busy}>
              登出大廳
            </button>
          </div>

          <div className="lobby-card lobby-controls">
            <label className="lobby-field">
              電腦難度
              <select data-testid="lobby-difficulty" value={difficulty} onChange={(event) => setDifficulty(event.target.value)} disabled={busy}>
                {Object.entries(DIFFICULTY_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </label>
            <button type="button" className="lobby-primary" data-testid="lobby-new-game" onClick={() => run(() => startMatch(difficulty))} disabled={busy}>
              {playing ? '放棄並開新局' : '開新局'}
            </button>
            {playing && (
              <button type="button" className="lobby-secondary" data-testid="lobby-resign" onClick={() => run(() => resignMatch(match.id))} disabled={busy}>
                認輸
              </button>
            )}
          </div>

          {match && (
            <div className="lobby-board" data-testid="lobby-board" data-match-status={match.status}>
              <p className="lobby-score" data-testid="lobby-score">
                你（黑）{pieces.black}：電腦（白）{pieces.white}，難度 {DIFFICULTY_LABELS[match.difficulty]}
              </p>
              {match.result && (
                <p className="lobby-result" data-testid="lobby-result" data-outcome={match.result.outcome}>
                  {match.result.resigned ? '你已認輸，' : ''}{OUTCOME_LABELS[match.result.outcome]}
                </p>
              )}
              <Board board={match.board} validMoves={validMoves} onCellClick={(row, col) => playing && !busy && run(() => sendMove(match.id, row, col))} />
            </div>
          )}
        </>
      )}

      {error && <p className="lobby-error" role="alert" data-testid="lobby-error">{error}</p>}
    </section>
  );
};

export default LobbyMatch;
