#!/usr/bin/env node
/**
 * 自對打代理指標。用法：
 *   node scripts/selfplay.mjs [--games 200] [--engine src/utils/gameUtils.js] [--out file.json]
 * 輸出 JSON：各難度強弱勝率、先後手、局長分布、開局熵、對局重複率。
 */
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { headToHead } from '../src/utils/selfplay.js';

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, v, i, all) => (v.startsWith('--') ? [...acc, [v.slice(2), all[i + 1]]] : acc), []));
const games = Number(args.games || 200);
const hellGames = Number(args['hell-games'] || Math.min(games, 40));
const engine = await import(pathToFileURL(resolve(args.engine || 'src/utils/gameUtils.js')).href);
const bot = {
  easy: (b, c, r) => engine.getAIMoveEasy(b, c, r),
  medium: (b, c, r) => engine.getAIMoveMedium(b, c, r),
  hard: (b, c, r) => engine.getAIMoveHard(b, c, r),
  hell: (b, c, r) => engine.getAIMoveHell(b, c, r),
};

const run = (label, a, b, n) => {
  const started = performance.now();
  const r = headToHead(engine, { a: bot[a], b: bot[b], games: n });
  const ms = Math.round(performance.now() - started);
  process.stderr.write(`${label} ${n} 局 ${ms}ms\n`);
  return { ...r, msPerGame: Math.round(ms / n) };
};

const report = {
  engine: args.engine || 'src/utils/gameUtils.js',
  games,
  hellGames,
  ladder: {
    'medium-vs-easy': run('medium vs easy', 'medium', 'easy', games),
    'hard-vs-medium': run('hard vs medium', 'hard', 'medium', games),
    'hell-vs-hard': run('hell vs hard', 'hell', 'hard', hellGames),
  },
  mirror: {
    easy: run('easy 互打', 'easy', 'easy', games),
    medium: run('medium 互打', 'medium', 'medium', games),
    hard: run('hard 互打', 'hard', 'hard', games),
  },
  vsEasy: {
    hell: run('hell vs easy', 'hell', 'easy', hellGames),
  },
};
const json = JSON.stringify(report, null, 2);
if (args.out) writeFileSync(args.out, `${json}\n`);
process.stdout.write(`${json}\n`);
