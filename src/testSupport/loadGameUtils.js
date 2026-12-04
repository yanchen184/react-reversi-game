import fs from 'fs';
import path from 'path';
import { transformSync } from '@babel/core';

export const gameUtilsPath = path.join(process.cwd(), 'src/utils/gameUtils.js');

export const compile = (source) =>
  transformSync(source, {
    filename: gameUtilsPath,
    babelrc: false,
    configFile: false,
    presets: ['react-app'],
  }).code;

// 產品碼以 eval 當變數名而無法編譯；只在記憶體內改名，其餘邏輯照原樣執行。
export const loadGameUtils = () => {
  const source = fs.readFileSync(gameUtilsPath, 'utf8').replace(/\beval\b/g, 'evaluation');
  const module = { exports: {} };
  // eslint-disable-next-line no-new-func
  new Function('module', 'exports', 'require', compile(source))(module, module.exports, require);
  return module.exports;
};
