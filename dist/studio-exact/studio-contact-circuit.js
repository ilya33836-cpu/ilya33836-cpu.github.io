// Original decorative signal-system drawing. Coordinates describe illustration,
// not a buildable electrical design. Shared by the ink renderer and static SVG.
const PALETTE = Object.freeze({ ink: '#b7e8ed', signal: '#6ed8e8', power: '#ffc281' });
const round = value => Math.round(value * 100) / 100;

function drawingTools(layout, portrait) {
  const scaleX = layout.width / (portrait ? 720 : 1120);
  const scaleY = layout.height / (portrait ? 1000 : 694);
  const group = { x: 0, y: 0, scale: 1, paths: [], labels: [] };

  function path(points, { color = PALETTE.ink, width = 1.6, opacity = .76, stage = .35, dash } = {}) {
    const scaled = points.map(([x, y]) => [round(x * scaleX), round(y * scaleY)]);
    group.paths.push({
      points: scaled,
      d: 'M' + scaled.map(point => point.join(' ')).join('L'),
      color, width, opacity, stage, ...(dash ? { dash } : {}),
    });
  }
  function wire(points, color = PALETTE.signal, width = 1.8) {
    path(points, { color, width, opacity: .84, stage: .2 });
  }
  function text(text, x, y, { size = 12, color = PALETTE.ink, align = 'start', rotation = 0 } = {}) {
    group.labels.push({
      text, x: round(x * scaleX), y: round(y * scaleY), size, color, align, rotation,
      stage: .6, opacity: .86,
    });
  }
  function ring(x, y, radius = 3, color = PALETTE.ink, width = 1.4) {
    const points = Array.from({ length: 13 }, (_, index) => {
      const angle = index * Math.PI / 6;
      return [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius];
    });
    path(points, { color, width, opacity: .9 });
  }
  function junction(x, y, color = PALETTE.signal) {
    ring(x, y, 2.5, color, 1.6);
  }
  function bus(stops, y, color = PALETTE.signal) {
    for (let index = 1; index < stops.length; index++) wire([[stops[index - 1], y], [stops[index], y]], color, 2.5);
  }
  function resistor(x, y, vertical = false, color = PALETTE.ink) {
    const at = (a, b) => vertical ? [x + b, y + a] : [x + a, y + b];
    path([at(-27, 0), at(-14, 0)], { color });
    path([at(-14, -5), at(14, -5), at(14, 5), at(-14, 5), at(-14, -5)], { color, width: 1.9 });
    path([at(14, 0), at(27, 0)], { color });
  }
  function capacitor(x, y, vertical = false, color = PALETTE.ink) {
    const at = (a, b) => vertical ? [x + b, y + a] : [x + a, y + b];
    path([at(-22, 0), at(-4, 0)], { color });
    path([at(-4, -10), at(-4, 10)], { color, width: 2 });
    path([at(4, -10), at(4, 10)], { color, width: 2 });
    path([at(4, 0), at(22, 0)], { color });
  }
  function ground(x, y, color = PALETTE.ink) {
    path([[x, y - 9], [x, y]], { color, width: 1.4 });
    for (let index = 0; index < 3; index++) {
      const half = 9 - index * 3;
      path([[x - half, y + index * 4], [x + half, y + index * 4]], { color, width: 1.4 });
    }
  }
  function chip(x, y, width, height, count, name, color = PALETTE.ink) {
    path([[x + 7, y], [x + width - 7, y], [x + width, y + 7],
      [x + width, y + height], [x, y + height], [x, y + 7], [x + 7, y]], { color, width: 2 });
    const left = [], right = [];
    for (let index = 0; index < count; index++) {
      const pinY = y + 12 + index * (height - 24) / Math.max(1, count - 1);
      path([[x - 14, pinY], [x, pinY]], { color, width: 1.8 });
      path([[x + width, pinY], [x + width + 14, pinY]], { color, width: 1.8 });
      left.push([x - 14, pinY]);
      right.push([x + width + 14, pinY]);
    }
    ring(x + 10, y + 11, 2.4, color);
    text(name, x + width / 2, y + height / 2 + 4, { color, align: 'middle', size: 14 });
    return { left, right, top: [x + width / 2, y], bottom: [x + width / 2, y + height] };
  }
  function connector(x, y, count, name, direction = 1) {
    const height = (count - 1) * 15 + 24;
    path([[x, y], [x + 25, y], [x + 29, y + 4], [x + 29, y + height - 4],
      [x + 25, y + height], [x, y + height], [x, y]], { width: 2.1 });
    const pins = [];
    for (let index = 0; index < count; index++) {
      const pinY = y + 12 + index * 15;
      const edge = direction > 0 ? x + 29 : x;
      ring(x + 14, pinY, 3);
      path([[edge, pinY], [edge + direction * 15, pinY]], { width: 1.8 });
      pins.push([edge + direction * 15, pinY]);
    }
    text(name, x + 14, y - 8, { align: 'middle' });
    return pins;
  }
  function testPoint(x, y, direction = -1) {
    wire([[x, y], [x, y + direction * 14]], PALETTE.power, 1.6);
    ring(x, y + direction * 20, 5, PALETTE.power, 1.8);
  }
  function amplifier(x, y, name) {
    path([[x - 29, y - 26], [x - 29, y + 26], [x + 27, y], [x - 29, y - 26]], { width: 2 });
    wire([[x - 44, y - 12], [x - 29, y - 12]], PALETTE.ink);
    wire([[x - 44, y + 12], [x - 29, y + 12]], PALETTE.ink);
    wire([[x + 27, y], [x + 43, y]]);
    text('−', x - 23, y - 8, { size: 14 });
    text('+', x - 23, y + 16, { size: 14 });
    text(name, x - 5, y - 34, { align: 'middle' });
  }
  return { group, path, wire, text, ring, junction, bus, resistor, capacitor, ground, chip, connector, testPoint, amplifier };
}

function landscape(d) {
  const { wire, path, text, junction, bus, resistor, capacitor, ground, chip, connector, testPoint, amplifier } = d;
  const input = connector(45, 94, 5, 'J1');
  const receiver = chip(145, 95, 124, 74, 5, 'RX');
  const driver = chip(856, 98, 126, 70, 5, 'TX');
  const output = connector(1045, 94, 5, 'J2', -1);
  for (let index = 0; index < 5; index++) {
    wire([input[index], [112 + index * 4, input[index][1]], [112 + index * 4, receiver.left[index][1]], receiver.left[index]]);
    wire([driver.right[index], [1010 + index * 4, driver.right[index][1]], [1010 + index * 4, output[index][1]], output[index]]);
  }
  bus([55, 207, 360, 560, 760, 919, 1074], 43);
  bus([55, 207, 360, 560, 760, 919, 1074], 57, PALETTE.ink);
  wire([[207, 43], [207, 74], [receiver.top[0], 74], receiver.top]);
  wire([[919, 43], [919, 77], driver.top]);
  junction(207, 43); junction(919, 43);
  text('DATA', 60, 34, { color: PALETTE.signal });
  text('CLK', 1074, 76, { align: 'end' });
  for (const [x, chipPins, side] of [[331, receiver.right, 1], [794, driver.left, -1]]) {
    for (let index = 0; index < 3; index++) {
      const y = 179 + index * 10;
      const pin = chipPins[index + 1];
      wire([pin, [x - side * index * 10, pin[1]], [x - side * index * 10, y], [560 + side * (160 - index * 30), y]]);
    }
  }
  bus([332, 448, 560, 672, 794], 179);
  capacitor(340, 107, true); ground(340, 138);
  wire([[340, 85], [340, 57]]); junction(340, 57, PALETTE.ink);
  resistor(783, 102, true, PALETTE.power);
  wire([[783, 75], [783, 57]], PALETTE.power);
  wire([[783, 129], [783, 153], [824, 153]], PALETTE.power);
  testPoint(783, 153, 1);

  const sampler = chip(52, 248, 116, 84, 6, 'U1');
  const buffer = chip(950, 251, 118, 82, 6, 'U2');
  wire([receiver.bottom, [207, 213], [190, 213], [190, 260], sampler.right[0]]);
  wire([driver.bottom, [919, 213], [926, 213], [926, 263], buffer.left[0]]);
  for (let index = 1; index < 4; index++) {
    wire([sampler.right[index], [196 + index * 8, sampler.right[index][1]], [196 + index * 8, 309 + index * 5], [360 + index * 31, 309 + index * 5]]);
    wire([buffer.left[index], [924 - index * 8, buffer.left[index][1]], [924 - index * 8, 309 + index * 5], [760 - index * 31, 309 + index * 5]]);
    wire([[360 + index * 31, 309 + index * 5], [760 - index * 31, 309 + index * 5]]);
  }
  bus([242, 360, 380], 307);
  bus([434, 560, 636, 691], 307);
  bus([735, 879], 307);
  resistor(407, 307); capacitor(713, 307);
  const control = chip(484, 427, 152, 43, 3, 'CTRL', PALETTE.signal);
  for (const [x, pin, source] of [[271, control.left[0], sampler.right[4]], [849, control.right[0], buffer.left[4]]]) {
    wire([source, [x, source[1]], [x, 419], [pin[0], 419], pin]);
    junction(x, 419);
  }
  wire([[434, 307], [458, 307], [458, 415], [560, 415], control.top]);
  wire([[691, 307], [666, 307], [666, 415], [615, 415], [615, 427]]);
  testPoint(458, 415);

  amplifier(126, 419, 'A1');
  resistor(74, 373);
  wire([[47, 373], [37, 373], [37, 407], [82, 407]]);
  wire([[101, 373], [178, 373], [178, 419], [169, 419]]);
  wire([[82, 431], [63, 431], [63, 461]]); ground(63, 470);
  wire([[169, 419], [204, 419], [204, 459], [256, 459]]); junction(178, 419);
  capacitor(204, 489, true); wire([[204, 459], [204, 467]]); ground(204, 520);
  amplifier(994, 419, 'A2');
  wire([[950, 407], [909, 407], [909, 373], [950, 373]]);
  wire([[1004, 373], [1047, 373], [1047, 419], [1037, 419]]);
  resistor(977, 373);
  wire([[950, 431], [929, 431], [929, 459], [864, 459]]);
  capacitor(1071, 458, true); wire([[1037, 419], [1071, 419], [1071, 436]]); ground(1071, 489);

  const power = chip(69, 554, 110, 57, 4, 'PWR', PALETTE.power);
  wire([input[4], [107, input[4][1]], [107, 189], [37, 189]], PALETTE.power);
  wire([[37, 189], [37, 219], [30, 226], [30, 534], [41, 545], [41, 566], power.left[0]], PALETTE.power);
  wire([power.right[1], [228, power.right[1][1]], [228, 626], [370, 626]], PALETTE.power);
  testPoint(228, 626);
  capacitor(51, 509, true, PALETTE.power); wire([[51, 487], [51, 482], [30, 482]], PALETTE.power);
  wire([[51, 531], [51, 540]], PALETTE.power); ground(51, 549);
  const service = connector(1045, 543, 5, 'J3', -1);
  for (let index = 0; index < 4; index++) {
    wire([service[index], [990 - index * 15, service[index][1]], [990 - index * 15, 626 + index * 10], [747 + index * 26, 626 + index * 10]]);
  }
  bus([276, 370, 472, 648, 747, 870, 980], 626);
  bus([276, 370, 377], 656, PALETTE.ink);
  bus([431, 560, 648, 695], 656, PALETTE.ink);
  bus([739, 870, 980], 656, PALETTE.ink);
  path([[512, 640], [524, 640], [524, 650], [538, 650], [538, 640], [552, 640]], { color: PALETTE.signal, width: 1.7 });
  text('SYNC', 567, 650, { color: PALETTE.signal });
  resistor(404, 656); capacitor(717, 656);
  ground(305, 672); ground(851, 672);
  wire([[305, 656], [305, 663]], PALETTE.ink); wire([[851, 656], [851, 663]], PALETTE.ink);
  testPoint(870, 626);
}

function portrait(d) {
  const { wire, path, text, junction, bus, resistor, capacitor, ground, chip, connector, testPoint, amplifier } = d;
  const input = connector(37, 54, 4, 'J1');
  const output = connector(654, 54, 4, 'J2', -1);
  const receiver = chip(109, 118, 104, 80, 5, 'RX');
  const driver = chip(507, 118, 104, 80, 5, 'TX');
  for (let index = 0; index < 4; index++) {
    wire([input[index], [88 + index * 4, input[index][1]], [88 + index * 4, receiver.left[index][1]], receiver.left[index]]);
    wire([driver.right[index], [632 - index * 4, driver.right[index][1]], [632 - index * 4, output[index][1]], output[index]]);
  }
  bus([85, 161, 280, 440, 559, 635], 37);
  bus([85, 161, 280, 440, 559, 635], 55, PALETTE.ink);
  wire([[161, 37], [161, 118]]); wire([[559, 37], [559, 118]]);
  junction(161, 37); junction(559, 37);
  capacitor(248, 64); resistor(470, 64, false, PALETTE.power);
  wire([[226, 64], [218, 64], [218, 55]], PALETTE.ink);
  wire([[443, 64], [436, 64], [436, 55]], PALETTE.power);
  text('DATA', 90, 28, { color: PALETTE.signal });
  text('CLK', 635, 28, { align: 'end' });
  for (let index = 0; index < 3; index++) {
    const y = 221 + index * 14;
    const leftEnd = index === 0 ? 291 : 360;
    const rightEnd = index === 2 ? 425 : 360;
    wire([receiver.right[index + 1], [238 + index * 12, receiver.right[index + 1][1]], [238 + index * 12, y], [leftEnd, y]]);
    wire([driver.left[index + 1], [482 - index * 12, driver.left[index + 1][1]], [482 - index * 12, y], [rightEnd, y]]);
    junction(360, y);
  }
  resistor(318, 221); capacitor(403, 249);
  wire([[345, 221], [360, 221]]); wire([[381, 249], [360, 249]]);
  testPoint(459, 249);

  const left = chip(31, 355, 73, 76, 4, 'U1');
  const right = chip(616, 355, 73, 76, 4, 'U2');
  wire([receiver.bottom, [161, 273], [119, 273], [119, 340], [68, 340], [68, 355]]);
  wire([driver.bottom, [559, 273], [601, 273], [601, 340], [652, 340], [652, 355]]);
  for (let index = 0; index < 3; index++) {
    wire([left.right[index], [127 + index * 10, left.right[index][1]], [127 + index * 10, 459 + index * 12], [260, 459 + index * 12]]);
    wire([right.left[index], [593 - index * 10, right.left[index][1]], [593 - index * 10, 459 + index * 12], [460, 459 + index * 12]]);
  }
  const control = chip(276, 467, 168, 43, 3, 'CTRL', PALETTE.signal);
  wire([[260, 471], control.left[0]]); wire([control.right[0], [460, 471]]);
  wire([[260, 483], control.left[1]]); wire([control.right[1], [460, 483]]);
  bus([163, 262, 360, 458, 557], 459);
  wire([[360, 459], control.top]); junction(360, 459);

  amplifier(62, 577, 'A1'); amplifier(658, 577, 'A2');
  wire([[18, 565], [18, 448], [49, 448], [49, 431]]);
  wire([[614, 565], [602, 565], [602, 448], [671, 448], [671, 431]]);
  resistor(127, 584, true); resistor(593, 584, true);
  wire([[105, 577], [127, 577], [127, 557]]);
  wire([[701, 577], [707, 577], [707, 654], [593, 654], [593, 611]]);
  wire([[18, 589], [18, 630], [77, 630]]); ground(77, 639);
  wire([[614, 589], [614, 623], [650, 623]]); ground(650, 632);
  capacitor(127, 646, true); wire([[127, 611], [127, 624]]); ground(127, 677);
  capacitor(593, 689); wire([[615, 689], [650, 689], [650, 660]]); ground(650, 669);
  const power = chip(282, 671, 156, 37, 2, 'PWR', PALETTE.power);
  bus([156, 268, 360, 452, 564], 663);
  wire([[360, 663], power.top], PALETTE.power);
  wire([power.left[0], [237, 683], [237, 658], [164, 658]], PALETTE.power);
  testPoint(237, 658);
  wire([power.right[0], [473, 683], [473, 658], [558, 658]], PALETTE.power);
  wire([[127, 681], [127, 699], [55, 699], [45, 709], [45, 865], [55, 875], [142, 875]]);
  wire([[593, 711], [665, 711], [675, 721], [675, 865], [665, 875], [577, 875]]);

  const service = chip(270, 889, 180, 47, 3, 'I/O');
  const lowLeft = connector(65, 886, 4, 'J3');
  const lowRight = connector(626, 886, 4, 'J4', -1);
  for (let index = 0; index < 3; index++) {
    wire([lowLeft[index], [171 + index * 14, lowLeft[index][1]], [171 + index * 14, service.left[index][1]], service.left[index]]);
    wire([service.right[index], [548 - index * 14, service.right[index][1]], [548 - index * 14, lowRight[index][1]], lowRight[index]]);
  }
  wire([lowLeft[3], [111, lowLeft[3][1]], [111, 966]]);
  wire([lowRight[3], [609, lowRight[3][1]], [609, 966]]);
  bus([111, 185], 966);
  bus([239, 360, 450, 488], 966);
  bus([532, 609], 966);
  resistor(212, 966); capacitor(510, 966);
  wire([service.bottom, [360, 966]]); junction(360, 966);
  testPoint(568, 966);
  path([[310, 952], [320, 952], [320, 942], [332, 942], [332, 952], [344, 952]], { color: PALETTE.signal });
  text('SYNC', 380, 954, { color: PALETTE.signal });
}

export function circuitArtwork(layout) {
  const isPortrait = layout.height > layout.width;
  const tools = drawingTools(layout, isPortrait);
  if (isPortrait) portrait(tools);
  else landscape(tools);
  // Tight, line-specific clearances retain circuitry through the middle of the
  // sheet. The physical key keeps its own small protected backing.
  const holes = isPortrait ? [
    [120, 294, 480, 77], [178, 372, 364, 77],
    [70, 520, 580, 40], [112, 563, 496, 40], [242, 606, 236, 40],
    [238, 79, 244, 112],
  ] : [
    [226, 205, 668, 82], [291, 331, 538, 36], [302, 368, 516, 37],
    [408, 70, 304, 91],
  ];
  const scaleX = layout.width / (isPortrait ? 720 : 1120);
  const scaleY = layout.height / (isPortrait ? 1000 : 694);
  const scaledHoles = holes.map(([x, y, width, height]) =>
    [x * scaleX, y * scaleY, width * scaleX, height * scaleY]);
  const { left, top, width, height } = layout.button;
  scaledHoles.push([left - 12, top - 12, width + 24, height + 24]);
  return { groups: [tools.group], holes: scaledHoles };
}
