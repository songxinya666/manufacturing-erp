/**
 * 生成汉字→拼音（无声调）压缩表，供 index.html 内联使用。
 * 覆盖 U+4E00 ~ U+9FFF（CJK 统一汉字基本区，20992 字）。
 * 产物：build/pinyin_data.js
 */
const fs = require('fs');
const { pinyin } = require('pinyin-pro');

const B62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const START = 0x4e00, END = 0x9fff;

const syls = [];            // 音节表，索引 0 固定为空串
const idx = { '': 0 };
const map = [];

for (let c = START; c <= END; c++) {
  const ch = String.fromCharCode(c);
  let py = '';
  try {
    py = pinyin(ch, { toneType: 'none', type: 'string', multiple: false, v: false }) || '';
  } catch (e) { py = ''; }
  py = py.replace(/[^a-z]/gi, '').toLowerCase();
  if (!syls.includes(py) && idx[py] === undefined) { idx[py] = syls.length; syls.push(py); }
  const n = idx[py] || 0;
  map.push(B62[Math.floor(n / 62)] + B62[n % 62]);
}

const out = '/* 汉字拼音压缩表：U+4E00 起，每 2 个 base62 字符对应一个音节索引 */\n' +
  'const PY_SYL=' + JSON.stringify(syls.join(' ')) + '.split(" ");\n' +
  'const PY_MAP=' + JSON.stringify(map.join('')) + ';\n' +
  'const PY_B62="' + B62 + '";\n';

fs.writeFileSync(__dirname + '/pinyin_data.js', out, 'utf8');
console.log('syllables', syls.length, 'chars', map.length, 'bytes', out.length);
console.log('demo 宋忻亚 =', ['宋', '忻', '亚'].map(ch => {
  const n = idx[pinyin(ch, { toneType: 'none', type: 'string', multiple: false, v: false }).replace(/[^a-z]/gi, '').toLowerCase()] || 0;
  return syls[n];
}).join(''));
