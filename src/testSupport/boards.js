// B＝黑、W＝白、.＝空
export const parseBoard = (text) =>
  text.trim().split(/\s+/).map((row) =>
    [...row].map((cell) => ({ B: 'black', W: 'white' }[cell] || null))
  );

// 黑下 C1 後白無子可下；黑再下 C4，白就有子可下。
export const whitePasses = parseBoard(`
  BW...... ........ ........ BW......
  ..W..... ........ ........ ........`);

// 黑開局無子可下；白下 C4 後黑有子可下，白也還能下 C6。
export const blackPasses = parseBoard(`
  ........ ........ ........ WB......
  ..B..... ........ WB...... ........`);
