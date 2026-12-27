export const PANEL_WIDTH = 560;
export const PANEL_HEIGHT = 280;
export const REEL_INSET = Object.freeze({ left: 300, top: 46, width: 230, height: 184 });
export const TEAM_SURFACE = Object.freeze({ width: 1120, height: 160 });
export const CONTACT_SURFACE = Object.freeze({
  width: 1120, height: 694,
  button: Object.freeze({ left: 270, top: 490, width: 580, height: 108 }),
});
export const PORTRAIT_CONTACT_SURFACE = Object.freeze({
  width: 720, height: 1000,
  button: Object.freeze({ left: 76, top: 730, width: 568, height: 128 }),
});

function wrapText(context, text, limit) {
  const words = text.trim().split(/\s+/);
  const whole = words.join(' ');
  if (!whole || context.measureText(whole).width <= limit) return whole ? [whole] : [];

  let balanced;
  let difference = Infinity;
  for (let index = 1; index < words.length; index++) {
    const first = words.slice(0, index).join(' ');
    const second = words.slice(index).join(' ');
    const a = context.measureText(first).width;
    const b = context.measureText(second).width;
    if (Math.max(a, b) <= limit && Math.abs(a - b) < difference) {
      balanced = [first, second];
      difference = Math.abs(a - b);
    }
  }
  if (balanced) return balanced;

  const lines = [];
  let line = '';
  for (const word of words) {
    const next = line ? line + ' ' + word : word;
    if (line && context.measureText(next).width > limit) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function printedLines(context, element, width) {
  if (!element) return [];
  return [...element.childNodes].map(node => node.nodeName === 'BR' ? '\n' : node.textContent)
    .join('').split('\n').flatMap(line => wrapText(context, line, width));
}

function roundedShape(context, x, y, width, height, radius) {
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
}

function arrow(context, x, y, scale = 1) {
  context.save();
  context.translate(x, y);
  context.scale(scale, scale);
  context.lineWidth = 1.8;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.beginPath();
  context.moveTo(-6, 6);
  context.lineTo(7, -7);
  context.moveTo(-1, -7);
  context.lineTo(7, -7);
  context.lineTo(7, 1);
  context.stroke();
  context.restore();
}

function fixing(context, x, y, radius = 3.2, dark = false) {
  context.beginPath();
  context.arc(x, y, radius + .7, 0, Math.PI * 2);
  context.fillStyle = dark ? '#030c1680' : '#65748258';
  context.fill();
  context.beginPath();
  context.arc(x - .25, y - .35, radius, 0, Math.PI * 2);
  context.fillStyle = dark ? '#8796a1' : '#b7c1c9';
  context.fill();
  context.strokeStyle = dark ? '#283b4a' : '#5c6b77';
  context.lineWidth = .8;
  context.beginPath();
  context.moveTo(x - radius * .55, y);
  context.lineTo(x + radius * .55, y);
  context.stroke();
}

function satin(context, width, height, dark = false) {
  const finish = context.createLinearGradient(0, 0, width * .30, height);
  finish.addColorStop(0, dark ? '#172b3e' : '#e5ebee');
  finish.addColorStop(.48, dark ? '#122639' : '#dce4e9');
  finish.addColorStop(1, dark ? '#102234' : '#d0dbe2');
  context.fillStyle = finish;
  context.fillRect(0, 0, width, height);
  // Fine print-scale grain; the large folds and shadows are real geometry.
  context.fillStyle = dark ? '#c2d9e503' : '#ffffff0b';
  for (let y = 3; y < height; y += 4) context.fillRect(0, y, width, .5);
  context.fillStyle = dark ? '#cee0e524' : '#ffffffa6';
  context.fillRect(1, 0, width - 2, 1.25);
  context.fillStyle = dark ? '#000b135e' : '#6377854f';
  context.fillRect(1, height - 1.4, width - 2, 1.4);
}

// Small functional symbols use one line weight and the same ink as the print.
function pictogram(context, topic, x, y, size) {
  context.save();
  context.translate(x, y);
  context.scale(size / 64, size / 64);
  context.strokeStyle = '#213b50';
  context.fillStyle = '#213b50';
  context.lineWidth = 2.8;
  context.lineCap = 'square';
  context.lineJoin = 'miter';
  const line = (...points) => {
    context.beginPath();
    context.moveTo(points[0], points[1]);
    for (let index = 2; index < points.length; index += 2) context.lineTo(points[index], points[index + 1]);
    context.stroke();
  };
  const box = (left, top, width, height) => context.strokeRect(left, top, width, height);
  if (topic === 'teams') {
    box(24, 6, 16, 14);
    box(4, 43, 16, 14);
    box(44, 43, 16, 14);
    line(32, 20, 32, 32, 12, 32, 12, 43);
    line(32, 32, 52, 32, 52, 43);
  } else if (topic === 'ai') {
    line(11, 54, 11, 6, 38, 6, 49, 17, 49, 29);
    line(37, 6, 37, 18, 49, 18);
    line(20, 26, 34, 26);
    line(20, 35, 29, 35);
    context.beginPath();
    context.arc(42, 43, 10, 0, Math.PI * 2);
    context.stroke();
    line(49, 50, 58, 59);
    line(20, 44, 25, 44);
  } else if (topic === 'updates') {
    box(8, 23, 29, 31);
    line(15, 16, 44, 16, 44, 45);
    line(22, 9, 51, 9, 51, 38);
    line(18, 38, 28, 38);
    line(23, 33, 23, 43);
  } else if (topic === 'film') {
    box(3, 8, 58, 47);
    context.beginPath();
    context.arc(32, 26, 7, 0, Math.PI * 2);
    context.stroke();
    context.beginPath();
    context.arc(32, 47, 13, Math.PI, 0);
    context.stroke();
    line(21, 61, 43, 61);
  } else if (topic === 'horror') {
    box(6, 9, 52, 46);
    line(6, 18, 58, 18);
    line(17, 9, 17, 18);
    line(29, 9, 29, 18);
    line(41, 9, 41, 18);
    line(51, 9, 51, 18);
    line(20, 32, 26, 35);
    line(44, 32, 38, 35);
    line(27, 46, 32, 42, 37, 46);
  } else {
    box(5, 9, 54, 44);
    line(5, 21, 59, 21);
    context.fillRect(12, 14, 3, 3);
    context.fillRect(19, 14, 3, 3);
    box(13, 29, 16, 15);
    line(37, 30, 51, 30);
    line(37, 37, 51, 37);
    line(37, 44, 46, 44);
  }
  context.restore();
}

export function paintGallerySign(context, width, height, sign, side, preview) {
  context.save();
  context.scale(width / PANEL_WIDTH, height / PANEL_HEIGHT);
  context.clearRect(0, 0, PANEL_WIDTH, PANEL_HEIGHT);
  const index = ['offer-web', 'offer-teams', 'offer-ai', 'offer-updates', 'wall-video', 'wall-films'].indexOf(sign.dataset.case);
  const reel = sign.hasAttribute('data-reel');
  const accent = ['#197563', '#315f91', '#7756a7', '#ae6934', '#197563', '#315f91'][index] || '#197563';
  const background = context.createLinearGradient(0, 0, PANEL_WIDTH, PANEL_HEIGHT);
  background.addColorStop(0, '#f8faf8');
  background.addColorStop(1, '#e8eee9');
  context.fillStyle = background;
  context.fillRect(0, 0, PANEL_WIDTH, PANEL_HEIGHT);
  context.fillStyle = accent;
  context.fillRect(0, 0, 7, PANEL_HEIGHT);
  context.strokeStyle = '#c9d5cf';
  context.lineWidth = 1;
  context.strokeRect(7.5, .5, PANEL_WIDTH - 8, PANEL_HEIGHT - 1);

  context.textBaseline = 'top';
  context.fillStyle = accent;
  context.font = '700 13px "Golos Text Variable", "Segoe UI", sans-serif';
  context.fillText('ИЛЬЯ  /  УСЛУГИ', 34, 24);
  context.textAlign = 'right';
  context.fillText(String(index + 1).padStart(2, '0') + ' / 06', 529, 24);
  context.textAlign = 'left';
  context.strokeStyle = '#d7e1da';
  context.beginPath(); context.moveTo(34, 53); context.lineTo(529, 53); context.stroke();

  const heading = sign.querySelector('strong');
  const left = 34, textWidth = reel ? 240 : 257;
  let titleSize = 34;
  let title;
  do {
    context.font = `690 ${titleSize}px Geologica, "Segoe UI", sans-serif`;
    title = printedLines(context, heading, textWidth);
    if (title.length <= 2) break;
    titleSize -= 2;
  } while (titleSize > 25);
  const titleLeading = titleSize * 1.12;
  context.fillStyle = '#142b2a';
  title.forEach((line, lineIndex) => context.fillText(line, left, 73 + lineIndex * titleLeading));

  const subtitleY = 80 + title.length * titleLeading + 12;
  context.font = '500 18px "Golos Text Variable", "Segoe UI", sans-serif';
  context.fillStyle = '#526863';
  printedLines(context, sign.querySelector('small'), textWidth)
    .slice(0, 2).forEach((line, lineIndex) => context.fillText(line, left, subtitleY + lineIndex * 23));

  const media = reel ? REEL_INSET : { left: 318, top: 71, width: 211, height: 145 };
  roundedShape(context, media.left - 3, media.top - 3, media.width + 6, media.height + 6, 12);
  context.fillStyle = '#d2dfd7'; context.fill();
  roundedShape(context, media.left, media.top, media.width, media.height, 9);
  context.fillStyle = '#e6ece8'; context.fill();
  context.save();
  roundedShape(context, media.left, media.top, media.width, media.height, 9);
  context.clip();
  if (preview && !reel) {
    const ratio = Math.max(media.width / preview.width, media.height / preview.height);
    const drawWidth = preview.width * ratio, drawHeight = preview.height * ratio;
    context.drawImage(preview, media.left + (media.width - drawWidth) / 2,
      media.top + (media.height - drawHeight) / 2, drawWidth, drawHeight);
  } else if (reel) {
    // The existing 3D video screen covers this exact aperture during playback.
    context.fillStyle = '#13232b';
    context.fillRect(media.left, media.top, media.width, media.height);
  } else {
    context.strokeStyle = accent;
    pictogram(context, sign.dataset.art, media.left + 75, media.top + 44, 60);
  }
  context.restore();

  const captions = { web: 'АВТОТЕХ', teams: 'AUTOHUB', ai: 'AI SALES AGENT', updates: 'LUMI AI' };
  context.fillStyle = '#647b72';
  context.font = '650 13px "Golos Text Variable", "Segoe UI", sans-serif';
  if (!reel) context.fillText(captions[sign.dataset.art] || 'ПРОЕКТ', media.left, 226);
  context.strokeStyle = '#d7e1da';
  context.beginPath(); context.moveTo(34, 243); context.lineTo(529, 243); context.stroke();
  context.fillStyle = '#2c5248';
  context.font = '650 15px "Golos Text Variable", "Segoe UI", sans-serif';
  context.fillText('СМОТРЕТЬ ПОДРОБНОСТИ', 34, 252);
  context.fillStyle = accent;
  context.beginPath(); context.arc(510, 259, 14, 0, Math.PI * 2); context.fill();
  context.strokeStyle = '#ffffff';
  arrow(context, 510, 259, .65);
  context.restore();
}

export function paintContactWall(context, width, height, copy, layout = CONTACT_SURFACE) {
  const { width: w, height: h } = layout;
  const portrait = h > w;
  const center = w / 2;
  context.save();
  context.scale(width / w, height / h);
  context.clearRect(0, 0, w, h);
  satin(context, w, h, true);
  roundedShape(context, 15, 15, w - 30, h - 30, 20);
  context.strokeStyle = '#7d94a132';
  context.lineWidth = 1.2;
  context.stroke();

  // Recessed acoustic perforations are deliberately quiet and evenly machined.
  const grilleWidth = portrait ? 220 : 268;
  const grilleHeight = portrait ? 65 : 45;
  const grilleTop = portrait ? 100 : 82;
  roundedShape(context, center - grilleWidth / 2 - 12, grilleTop - 12, grilleWidth + 24, grilleHeight + 24, 11);
  context.fillStyle = '#0a1926';
  context.fill();
  context.strokeStyle = '#546d7b40';
  context.stroke();
  context.fillStyle = '#020d16';
  for (let y = grilleTop; y <= grilleTop + grilleHeight; y += 9) {
    for (let x = center - grilleWidth / 2; x <= center + grilleWidth / 2; x += 9) {
      context.beginPath();
      context.arc(x, y, 1.45, 0, Math.PI * 2);
      context.fill();
    }
  }

  context.textAlign = 'center';
  context.textBaseline = 'top';
  context.font = `640 ${portrait ? 66 : 64}px Geologica, "Segoe UI", sans-serif`;
  context.fillStyle = '#eef4f6';
  const heading = copy.querySelector('h2');
  if (portrait) {
    printedLines(context, heading, w - 112)
      .forEach((line, index) => context.fillText(line, center, 300 + index * 78));
  } else {
    context.fillText(heading.textContent.trim(), center, 212, w - 150);
  }
  context.font = `450 ${portrait ? 32 : 28}px "Golos Text Variable", "Segoe UI", sans-serif`;
  context.fillStyle = '#bdcdd7';
  printedLines(context, copy.querySelector('p'), portrait ? 570 : 610)
    .forEach((line, index) => context.fillText(line, center, portrait ? 525 + index * 43 : 336 + index * 37));

  context.restore();
}

export function paintTeamPlate(context, width, height, names) {
  const { width: w, height: h } = TEAM_SURFACE;
  context.save();
  context.scale(width / w, height / h);
  context.clearRect(0, 0, w, h);
  satin(context, w, h);
  context.textBaseline = 'middle';
  context.textAlign = 'center';
  context.fillStyle = '#1c3549';
  const text = String(names || '').trim();
  let size = 80;
  do {
    context.font = `580 ${size}px Geologica, "Segoe UI", sans-serif`;
  } while (context.measureText(text).width > w - 132 && --size > 28);
  context.fillText(text, w / 2, h / 2 + 1);
  context.restore();
}

// Map a real plate's four projected corners onto its matching HTML link.
export function galleryLinkTransform(corners, width = PANEL_WIDTH, height = PANEL_HEIGHT) {
  const [x0,y0,x1,y1,x2,y2,x3,y3] = corners;
  const dx1 = x1-x2, dx2 = x3-x2, dx3 = x0-x1+x2-x3;
  const dy1 = y1-y2, dy2 = y3-y2, dy3 = y0-y1+y2-y3;
  const determinant = dx1*dy2 - dx2*dy1;
  if (Math.abs(determinant) < 1e-7) return null;
  const g = (dx3*dy2 - dx2*dy3) / determinant;
  const h = (dx1*dy3 - dx3*dy1) / determinant;
  const values = [
    (x1-x0+g*x1)/width, (y1-y0+g*y1)/width, 0, g/width,
    (x3-x0+h*x3)/height, (y3-y0+h*y3)/height, 0, h/height,
    0,0,1,0,x0,y0,0,1,
  ];
  return 'matrix3d(' + values.map(value => Math.round(value * 1e8) / 1e8).join(',') + ')';
}
