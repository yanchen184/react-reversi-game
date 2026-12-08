import { useState, useEffect, useMemo } from 'react';
import Board from './Board';
import GameInfo from './GameInfo';
import Controls from './Controls';
import './Game.css';
import { 
  initializeBoard, 
  getValidMoves, 
  makeMove, 
  getOpponentColor,
  countPieces, 
  BLACK, 
  WHITE, 
  isGameOver, 
  getGameResult,
  getAIMoveEasy,
  getAIMoveMedium,
  getAIMoveHard,
  getAIMoveHell
} from '../utils/gameUtils';

const PASS_DELAY = 1000;
const AI_DELAY = 500;
const HELL_AI_DELAY = 1000;

const AI_MOVES = {
  easy: getAIMoveEasy,
  medium: getAIMoveMedium,
  hard: getAIMoveHard,
  hell: getAIMoveHell
};

const Game = () => {
  const [board, setBoard] = useState(initializeBoard);
  const [currentPlayer, setCurrentPlayer] = useState(BLACK); // 黑方先手
  const [gameMode, setGameMode] = useState('ai'); // 默認為 AI 模式
  const [difficulty, setDifficulty] = useState('medium'); // 默認中等難度
  const [lastMove, setLastMove] = useState(null);

  const validMoves = useMemo(() => getValidMoves(board, currentPlayer), [board, currentPlayer]);
  const isOver = useMemo(() => isGameOver(board), [board]);
  const pieces = useMemo(() => countPieces(board), [board]);

  const isAITurn = gameMode === 'ai' && currentPlayer === WHITE;
  const mustPass = !isOver && validMoves.length === 0;
  const thinking = !isOver && !mustPass && isAITurn;

  // 自動跳過與電腦落子共用一個計時器，盤面、回合或設定改變時取消
  useEffect(() => {
    if (!mustPass && !thinking) return undefined;

    const takeTurn = () => {
      if (thinking) {
        const move = AI_MOVES[difficulty](board, currentPlayer);
        setBoard(makeMove(board, move.row, move.col, currentPlayer));
        setLastMove(move);
      }
      setCurrentPlayer(getOpponentColor(currentPlayer));
    };
    const aiDelay = difficulty === 'hell' ? HELL_AI_DELAY : AI_DELAY;
    const timer = setTimeout(takeTurn, mustPass ? PASS_DELAY : aiDelay);

    return () => clearTimeout(timer);
  }, [board, currentPlayer, difficulty, mustPass, thinking]);

  // 處理玩家落子
  const handleCellClick = (row, col) => {
    if (isAITurn || isOver || !validMoves.some(move => move.row === row && move.col === col)) {
      return;
    }

    setBoard(makeMove(board, row, col, currentPlayer));
    setLastMove({ row, col });
    setCurrentPlayer(getOpponentColor(currentPlayer));
  };

  // 手動跳過回合
  const skipTurn = () => setCurrentPlayer(getOpponentColor(currentPlayer));

  // 重新開始遊戲
  const startNewGame = () => {
    setBoard(initializeBoard());
    setLastMove(null);
    setCurrentPlayer(BLACK);
  };

  // 切換遊戲模式
  const handleGameModeChange = (mode) => {
    setGameMode(mode);
    startNewGame();
  };

  // 切換AI難度
  const handleDifficultyChange = (diff) => {
    setDifficulty(diff);
    startNewGame();
  };

  return (
    <div className="game">
      <GameInfo 
        currentPlayer={currentPlayer}
        blackCount={pieces.black}
        whiteCount={pieces.white}
        isGameOver={isOver}
        winner={isOver ? getGameResult(board) : null}
        gameMode={gameMode}
        difficulty={difficulty}
        skipTurn={mustPass && !isAITurn ? skipTurn : null}
        playerSkipped={mustPass}
        thinking={thinking}
      />
      
      <Board 
        board={board}
        validMoves={validMoves}
        onCellClick={handleCellClick}
        lastMove={lastMove}
      />
      
      <Controls 
        onRestart={startNewGame}
        onGameModeChange={handleGameModeChange}
        onDifficultyChange={handleDifficultyChange}
        gameMode={gameMode}
        difficulty={difficulty}
        isGameOver={isOver}
      />
    </div>
  );
};

export default Game;