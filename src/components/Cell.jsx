import { useState, useEffect } from 'react';
import './Cell.css';

const PIECE_LABELS = { black: '黑子', white: '白子' };

const describe = (coord, value, isValidMove, isLastMove) => {
  const state = value ? PIECE_LABELS[value] : isValidMove ? '可落子' : '空格';
  return `${coord} ${state}${isLastMove ? '，上一手' : ''}`;
};

const Cell = ({ coord, value, isValidMove, isLastMove, onClick }) => {
  const [animate, setAnimate] = useState(false);
  const [prevValue, setPrevValue] = useState(value);

  // 棋子顏色改變時播放翻面動畫
  useEffect(() => {
    if (prevValue !== value && prevValue !== null && value !== null) {
      setAnimate(true);
      const timer = setTimeout(() => setAnimate(false), 500);
      return () => clearTimeout(timer);
    }
    setPrevValue(value);
  }, [value, prevValue]);

  const classes = ['cell', isValidMove && 'valid-move', isLastMove && 'last-move'].filter(Boolean).join(' ');

  return (
    <button
      type="button"
      className={classes}
      onClick={onClick}
      aria-label={describe(coord, value, isValidMove, isLastMove)}
      aria-disabled={!isValidMove}
    >
      {value && <span className={`piece ${value}${animate ? ' animated' : ''}`} aria-hidden="true" />}
    </button>
  );
};

export default Cell;
