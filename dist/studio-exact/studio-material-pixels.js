// Identical material samples for the browser and its background worker.
  function hash(x, y, seed) {
    let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ seed;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }
  const smooth = t => t * t * (3 - 2 * t);
  const mix = (a, b, t) => a + (b - a) * t;
  function noise(u, v, cells, seed) {
    const x = u * cells, y = v * cells;
    const ix = Math.floor(x), iy = Math.floor(y);
    const tx = smooth(x - ix), ty = smooth(y - iy);
    const sample = (a, b) => hash((a % cells + cells) % cells, (b % cells + cells) % cells, seed);
    return mix(mix(sample(ix, iy), sample(ix + 1, iy), tx),
      mix(sample(ix, iy + 1), sample(ix + 1, iy + 1), tx), ty) - .5;
  }

export function officePixels(kind, size, channels) {
  const width = size, height = size;
  const entries = channels.map(channel => [channel, new Uint8ClampedArray(size * size * 4)]);
      for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
        const u = x / width, v = y / height;
        const fine = hash(x, y, 9187) - .5;
        const cloud = noise(u, v, 4, 142) * .66 + noise(u, v, 16, 243) * .34;
        let base, grain, relief, rough = 245;
        switch (kind) {
          case 'plaster':
            base = [220, 216, 207]; grain = cloud * 14 + fine * 6;
            relief = 128 + cloud * 27 + fine * 26; break;
          case 'stone': {
            const mineral = noise(u, v, 64, 332);
            const pore = hash(x, y, 711) > .994 ? -20 : 0;
            base = [215, 209, 197]; grain = cloud * 15 + mineral * 7 + fine * 3 + pore;
            relief = 128 + mineral * 20 + fine * 8 + pore; rough = 238 + cloud * 12; break;
          }
          case 'oak':
          case 'oakFloor': {
            const fibre = noise(u + Math.sin(v * Math.PI * 2) * .006, v, 128, 871);
            const wave = Math.sin((u * 92 + Math.sin(v * Math.PI * 2) * .24) * Math.PI * 2);
            const board = Math.floor(u * 8);
            const seam = kind === 'oakFloor' && (u * 8 % 1 < .012) ? -24 : 0;
            const boardTone = kind === 'oakFloor' ? (hash(board, 0, 31) - .5) * 13 : 0;
            base = [175, 151, 119]; grain = cloud * 13 + fibre * 13 + wave * 2 + fine * 3 + seam + boardTone;
            relief = 128 + fibre * 18 + wave * 5 + seam * 1.5; rough = 236 + fibre * 12; break;
          }
          case 'carpet': {
            const col = Math.floor(u * 4), row = Math.floor(v * 4);
            const thread = Math.sin(((col + row) % 2 ? x : y) * Math.PI) * 3;
            const seam = u * 4 % 1 < .004 || v * 4 % 1 < .004 ? -7 : 0;
            base = [153, 153, 143]; grain = (hash(col, row, 88) - .5) * 9 + fine * 18 + thread + seam;
            relief = 128 + fine * 72 + thread * 2; rough = 252; break;
          }
          case 'fabric': {
            const weave = Math.sin(x * Math.PI / 2) * 5 + Math.sin(y * Math.PI / 2) * 5;
            base = [103, 115, 112]; grain = fine * 13 + cloud * 9 + weave;
            relief = 128 + weave * 4 + fine * 25; rough = 250; break;
          }
          case 'metal': {
            const brush = (hash(Math.floor(u*12), y, 89) - .5) * 20;
            const machining = Math.sin(y * Math.PI * .72 + noise(u,v,8,42)*2.1) * 3;
            base = [225, 226, 224]; grain = brush * .22 + machining + cloud * 3 + fine;
            relief = 128 + brush * .60 + machining * .5 + fine * 3;
            rough = 158 + brush * 1.1 + cloud * 17; break;
          }
          case 'leaf': {
            const vein = Math.abs(u - .5) < .008 ? 14 : 0;
            const ribs = Math.pow(Math.max(0, Math.cos((v + Math.abs(u - .5) * .62) * Math.PI * 32)), 18) * 7;
            base = [201, 214, 179]; grain = cloud * 9 + fine * 3 + vein + ribs;
            relief = 128 + vein + ribs; rough = 231; break;
          }
          case 'stoneware': {
            const sx=u*96,sy=v*96,cx=Math.floor(sx),cy=Math.floor(sy);
            const active=hash(cx,cy,671)>.965;
            const dx=sx-cx-(.18+hash(cx,cy,918)*.64),dy=sy-cy-(.18+hash(cx,cy,412)*.64);
            const fleck=active ? -38*Math.max(0,1-Math.hypot(dx,dy)/(.10+hash(cx,cy,211)*.17)) : 0;
            base = [228, 224, 207]; grain = cloud * 18 + fine * 4 + fleck;
            relief = 128 + cloud * 7 + fine * 5 + fleck * .10;
            rough = 185 + cloud * 22 + fleck * .3; break;
          }
          case 'paper': {
            const fibre = noise(u, v, 128, 521) * 9;
            base = [244, 240, 225]; grain = fibre + fine * 4 + cloud * 4;
            relief = 128 + fibre * 2 + fine * 7; rough = 254; break;
          }
          case 'lacquer':
            base = [230, 232, 223]; grain = fine * 3 + cloud * 4;
            relief = 128 + fine * 7; rough = 215 + cloud * 14; break;
          case 'soil':
            base = [82, 73, 60]; grain = noise(u, v, 64, 51) * 40 + fine * 23;
            relief = 128 + grain; rough = 255; break;
          default:
            base = [238, 236, 229]; grain = cloud * 4 + fine * 4;
            relief = 128 + fine * 15; rough = 244;
        }
        const offset = (y * width + x) * 4;
        for (const [channel, data] of entries) {
          for (let c = 0; c < 3; c++) data[offset + c] = channel === 'color' ? base[c] + grain : channel === 'height' ? relief : rough;
          data[offset + 3] = 255;
        }
      }
  return Object.fromEntries(entries);
}
