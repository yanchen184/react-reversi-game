import { useCallback, useEffect, useState } from 'react';
import Board from './Board';
import { BLACK, WHITE, countPieces, getValidMoves, initializeBoard, makeMove } from '../utils/gameUtils';
import {
  LOBBY_ORIGIN,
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

const PREVIEW_BOARD = initializeBoard();

/** 進入時只接續進行中的對局；上一局已結束就回到開局前畫面，結果留在戰績裡。 */
const onlyPlayingMatch = (me) => (me.match?.status === 'playing' ? me : { ...me, match: null });

const coordOf = ({ row, col }) => `${String.fromCharCode(65 + col)}${row + 1}`;

/** 上一個實際落子（略過 pass），給棋盤標紅點。 */
const lastPlacedMove = (moves) => [...moves].reverse().find((move) => !move.pass) ?? null;

/** 玩家最後一手之後發生的事：電腦下在哪、誰被跳過。 */
const describeTurn = (moves) => {
  if (moves.length === 0) return '你執黑先下，點有小圓點的格子落子。';
  const lastPlayerIndex = moves.map((move) => move.by === BLACK && !move.pass).lastIndexOf(true);
  const after = moves.slice(lastPlayerIndex + 1);
  const aiCoords = after.filter((move) => move.by === WHITE && !move.pass).map(coordOf);
  const parts = [];
  if (aiCoords.length > 0) parts.push(`電腦下在 ${aiCoords.join('、')}`);
  if (after.some((move) => move.by === BLACK && move.pass)) parts.push('你無處可下，已自動跳過');
  if (after.some((move) => move.by === WHITE && move.pass)) parts.push('電腦無處可下，換你再下');
  return parts.length > 0 ? `${parts.join('；')}。` : '輪到你了。';
};

/** 以遊戲王大廳帳號對電腦：盤面、勝負與戰績都由服務端決定，名稱固定為大廳暱稱。 */
const LobbyMatch = () => {
  const [status, setStatus] = useState('loading');
  const [data, setData] = useState(null);
  const [difficulty, setDifficulty] = useState('easy');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [pendingMove, setPendingMove] = useState(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const user = await lobbySession();
      if (!user) {
        setData(null);
        setStatus('signed-out');
        return;
      }
      const me = onlyPlayingMatch(await fetchMe());
      if (DIFFICULTY_LABELS[me.match?.difficulty]) setDifficulty(me.match.difficulty);
      setData(me);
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
      setPendingMove(null);
    }
  };

  const playAt = (row, col) => {
    if (!playing || busy || !validMoves.some((move) => move.row === row && move.col === col)) return;
    setPendingMove({ row, col });
    run(() => sendMove(match.id, row, col));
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
  // 送出後先在本機畫出玩家這一手，等伺服器回傳電腦的回應
  const shownBoard = match && pendingMove ? makeMove(match.board, pendingMove.row, pendingMove.col, BLACK) : match?.board;
  const pieces = match ? countPieces(shownBoard) : null;
  const lastMove = pendingMove ?? (match ? lastPlacedMove(match.moves ?? []) : null);
  const turnText = pendingMove ? '電腦思考中…' : describeTurn(match?.moves ?? []);

  const difficultyField = (
    <label className="lobby-field">
      電腦難度
      <select data-testid="lobby-difficulty" value={difficulty} onChange={(event) => setDifficulty(event.target.value)} disabled={busy}>
        {Object.entries(DIFFICULTY_LABELS).map(([value, label]) => (
          <option key={value} value={value}>{label}</option>
        ))}
      </select>
    </label>
  );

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
          <p>暫時連不上對局伺服器，請確認網路後重試。</p>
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

          {match?.result ? (
            <div className="lobby-result-card" data-testid="lobby-result-card">
              <p className="lobby-result" data-testid="lobby-result" data-outcome={match.result.outcome}>
                {match.result.resigned ? '你已認輸，' : ''}{OUTCOME_LABELS[match.result.outcome]}
              </p>
              <div className="lobby-result-actions">
                {difficultyField}
                <button type="button" className="lobby-primary" data-testid="lobby-rematch" onClick={() => run(() => startMatch(difficulty))} disabled={busy}>
                  再來一局（{DIFFICULTY_LABELS[difficulty]}）
                </button>
                <a className="lobby-secondary" data-testid="lobby-back" href={LOBBY_ORIGIN}>回大廳</a>
              </div>
            </div>
          ) : (
            <div className="lobby-card lobby-controls">
              {difficultyField}
              <button type="button" className="lobby-primary" data-testid="lobby-new-game" onClick={() => run(() => startMatch(difficulty))} disabled={busy}>
                {playing ? '放棄並開新局' : '開新局'}
              </button>
              {playing && (
                <button type="button" className="lobby-secondary lobby-danger" data-testid="lobby-resign" onClick={() => run(() => resignMatch(match.id))} disabled={busy}>
                  認輸
                </button>
              )}
            </div>
          )}

          {!match && (
            <div className="lobby-board lobby-board-preview" data-testid="lobby-board-preview">
              <p className="lobby-score">尚未開局</p>
              <div className="lobby-preview-stage" inert="">
                <Board board={PREVIEW_BOARD} validMoves={[]} onCellClick={() => {}} />
                <p className="lobby-preview-hint">選好電腦難度，按「開新局」開始</p>
              </div>
            </div>
          )}

          {match && (
            <div className="lobby-board" data-testid="lobby-board" data-match-status={match.status}>
              <p className="lobby-score" data-testid="lobby-score">
                你（黑）{pieces.black}：電腦（白）{pieces.white}，難度 {DIFFICULTY_LABELS[match.difficulty]}
              </p>
              {playing && (
                <p className="lobby-turn" data-testid="lobby-turn" aria-live="polite" data-busy={Boolean(pendingMove)}>
                  {turnText}
                </p>
              )}
              <Board board={shownBoard} validMoves={validMoves} onCellClick={playAt} lastMove={lastMove} />
            </div>
          )}
        </>
      )}

      {error && <p className="lobby-error" role="alert" data-testid="lobby-error">{error}</p>}
    </section>
  );
};

export default LobbyMatch;
