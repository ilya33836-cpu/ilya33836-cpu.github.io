import { circuitArtwork } from './studio-contact-circuit.js?v=circuit-1';

const INK = '#b7e8ed';
const OPACITY = .34;
const round = value => Math.round(value * 100) / 100;

function clearHoles(context, holes) {
  context.globalAlpha = 1;
  context.globalCompositeOperation = 'destination-out';
  context.fillStyle = '#000';
  for (const [x, y, width, height] of holes) context.fillRect(x, y, width, height);
  context.globalCompositeOperation = 'source-over';
}
export function contactBlueprintSvg(layout) {
  const { groups, holes } = circuitArtwork(layout);
  const mask = `<mask id="blueprint-clear"><rect width="${layout.width}" height="${layout.height}" fill="white"/>`
    + holes.map(([x, y, width, height]) =>
      `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="black"/>`).join('') + '</mask>';
  const content = groups.map(group => {
    const paths = group.paths.map(path =>
      `<path d="${path.d}" fill="none" stroke="${path.color || INK}" stroke-width="${path.width}" stroke-opacity="${round(path.opacity * OPACITY)}"`
      + (path.dash ? ` stroke-dasharray="${path.dash.join(' ')}"` : '') + '/>').join('');
    const labels = group.labels.map(label =>
      `<text x="${label.x}" y="${label.y}" fill="${label.color || INK}" fill-opacity="${round(label.opacity * OPACITY)}"`
      + ` font-family="Consolas,monospace" font-weight="500" font-size="${label.size}" text-anchor="${label.align}">${label.text}</text>`).join('');
    return `<g transform="translate(${group.x} ${group.y}) scale(${group.scale})">${paths}${labels}</g>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${layout.width} ${layout.height}"><defs>${mask}</defs><g mask="url(#blueprint-clear)">${content}</g></svg>`;
}
// Split a polyline at the text/key masks before choosing a nearby contour. The
// pointer may be over a label, but the advancing pen always follows visible ink.
function visibleParts(points, holes, layout) {
  const parts = [];
  let chain = [];
  const hidden = (x, y) => x < 0 || y < 0 || x > layout.width || y > layout.height ||
    holes.some(([a, b, w, h]) => x > a && x < a + w && y > b && y < b + h);
  for (let index = 1; index < points.length; index++) {
    const a = points[index - 1];
    const b = points[index];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const cuts = [0, 1];
    for (const [x, y, w, h] of [...holes, [0, 0, layout.width, layout.height]]) {
      if (dx) for (const edge of [x, x + w]) {
        const t = (edge - a[0]) / dx;
        if (t > 0 && t < 1) cuts.push(t);
      }
      if (dy) for (const edge of [y, y + h]) {
        const t = (edge - a[1]) / dy;
        if (t > 0 && t < 1) cuts.push(t);
      }
    }
    cuts.sort((a, b) => a - b);
    for (let cut = 1; cut < cuts.length; cut++) {
      const start = cuts[cut - 1], end = cuts[cut];
      if (end - start < .00001) continue;
      const middle = (start + end) / 2;
      if (hidden(a[0] + dx * middle, a[1] + dy * middle)) {
        if (chain.length > 1) parts.push(chain);
        chain = [];
        continue;
      }
      const from = [a[0] + dx * start, a[1] + dy * start];
      const to = [a[0] + dx * end, a[1] + dy * end];
      if (!chain.length) chain.push(from);
      chain.push(to);
    }
  }
  if (chain.length > 1) parts.push(chain);
  return parts;
}
function projection(points, lengths, x, y) {
  let best = { distance: Infinity, along: 0 };
  for (let index = 1; index < points.length; index++) {
    const a = points[index - 1], b = points[index];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const t = Math.max(0, Math.min(1,
      ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)));
    const distance = Math.hypot(a[0] + dx * t - x, a[1] + dy * t - y);
    if (distance < best.distance) {
      best = { distance, along: lengths[index - 1] + (lengths[index] - lengths[index - 1]) * t };
    }
  }
  return best;
}

function mergeInterval(intervals, start, end) {
  const sorted = [...intervals, [start, end]].sort((a, b) => a[0] - b[0]);
  const merged = [];
  for (const interval of sorted) {
    const previous = merged.at(-1);
    if (previous && interval[0] <= previous[1] + .00001) {
      previous[1] = Math.max(previous[1], interval[1]);
    } else merged.push(interval.slice());
  }
  return merged;
}

// Persistent arc-length intervals: a stationary pointer genuinely extends strokes
// along their contours. A moved seed cannot erase previously drawn geometry.
export function createContactInk(layout) {
  const { groups, holes } = circuitArtwork(layout);
  const strokes = [];
  for (const group of groups) for (const path of group.paths) {
    const transformed = path.points.map(([x, y]) =>
      [group.x + x * group.scale, group.y + y * group.scale]);
    for (const points of visibleParts(transformed, holes, layout)) {
      const lengths = [0];
      for (let index = 1; index < points.length; index++) {
        lengths.push(lengths.at(-1) + Math.hypot(
          points[index][0] - points[index - 1][0], points[index][1] - points[index - 1][1]));
      }
      if (lengths.at(-1) > .001) strokes.push({
        points, lengths, length: lengths.at(-1),
        width: path.width * group.scale, opacity: path.opacity,
        color: path.color || INK, dash: path.dash?.map(n => n * group.scale), intervals: [], labels: [],
      });
    }
  }
  // A component designation appears when the pen reaches its part of the circuit.
  for (const group of groups) for (const label of group.labels) {
    const x = group.x + label.x * group.scale, y = group.y + label.y * group.scale;
    let closest, distance = Infinity, along;
    for (const stroke of strokes) {
      const point = projection(stroke.points, stroke.lengths, x, y);
      if (point.distance < distance) {
        closest = stroke;
        distance = point.distance;
        along = point.along;
      }
    }
    closest?.labels.push({ ...label, x, y, size: label.size * group.scale, along, shown: false });
  }
  let waves = [], lastSeed, drawnLength = 0;
  const complete = () => strokes.every(stroke => stroke.intervals.length === 1 &&
    stroke.intervals[0][0] < .00001 && stroke.intervals[0][1] >= stroke.length - .00001);

  function seed(x, y) {
    if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || y < 0 ||
        x > layout.width || y > layout.height || complete()) return false;
    if (lastSeed && Math.hypot(x - lastSeed[0], y - lastSeed[1]) < 16 && waves.length) return false;
    const projections = strokes.map(stroke => projection(stroke.points, stroke.lengths, x, y));
    const nearest = Math.min(...projections.map(point => point.distance));
    const duration = Math.max(...projections.map((point, index) =>
      ((point.distance - nearest) * 1.65 + strokes[index].length) / 175));
    waves.push({ age: 0, nearest, projections, duration });
    if (waves.length > 4) waves.shift();
    lastSeed = [x, y];
    return true;
  }

  function step(seconds, draw, showLabel) {
    if (!waves.length) return false;
    // Arc-length reveal is independent of frame rate; it has no physics integrator.
    const elapsed = Math.max(0, Math.min(1, Number.isFinite(seconds) ? seconds : 0));
    let changed = false;
    for (const wave of waves) {
      wave.age += elapsed;
      for (let index = 0; index < strokes.length; index++) {
        const stroke = strokes[index], point = wave.projections[index];
        const reach = wave.age * 175 - (point.distance - wave.nearest) * 1.65;
        if (reach <= 0) continue;
        const start = Math.max(0, point.along - reach);
        const end = Math.min(stroke.length, point.along + reach);
        if (end <= start) continue;
        let cursor = start;
        const added = [];
        for (const [a, b] of stroke.intervals) {
          if (b <= cursor) continue;
          if (a >= end) break;
          if (a > cursor) added.push([cursor, Math.min(a, end)]);
          cursor = Math.max(cursor, b);
        }
        if (cursor < end) added.push([cursor, end]);
        if (!added.length) continue;
        for (const [a, b] of added) {
          draw?.(stroke, a, b);
          drawnLength += b - a;
          changed = true;
          for (const label of stroke.labels) {
            if (!label.shown && a <= label.along && label.along <= b) {
              label.shown = true;
              showLabel?.(label);
            }
          }
        }
        stroke.intervals = mergeInterval(stroke.intervals, start, end);
      }
    }
    waves = complete() ? [] : waves.filter(wave => wave.age < wave.duration);
    return changed;
  }
  return {
    seed, step,
    reset() {
      waves = [];
      lastSeed = undefined;
      drawnLength = 0;
      for (const stroke of strokes) {
        stroke.intervals.length = 0;
        for (const label of stroke.labels) label.shown = false;
      }
    },
    get active() { return waves.length > 0; },
    get drawnLength() { return drawnLength; },
    strokes, holes,
  };
}

function paintStroke(context, stroke, start, end) {
  context.beginPath();
  let begun = false;
  for (let index = 1; index < stroke.points.length; index++) {
    const a = stroke.lengths[index - 1], b = stroke.lengths[index];
    if (b < start || a > end || b === a) continue;
    const p = stroke.points[index - 1], q = stroke.points[index];
    const from = Math.max(0, (start - a) / (b - a));
    const to = Math.min(1, (end - a) / (b - a));
    if (!begun) {
      context.moveTo(p[0] + (q[0] - p[0]) * from, p[1] + (q[1] - p[1]) * from);
      begun = true;
    }
    context.lineTo(p[0] + (q[0] - p[0]) * to, p[1] + (q[1] - p[1]) * to);
  }
  context.lineWidth = Math.max(1.1, stroke.width);
  context.strokeStyle = stroke.color;
  context.globalAlpha = stroke.opacity;
  context.setLineDash(stroke.dash || []);
  context.lineDashOffset = -start;
  context.stroke();
}

function paintLabel(context, label) {
  context.save();
  context.translate(label.x, label.y);
  context.rotate((label.rotation || 0) * Math.PI / 180);
  context.font = `500 ${label.size}px Consolas, monospace`;
  context.textAlign = label.align === 'middle' ? 'center' : label.align;
  context.fillStyle = label.color || INK;
  context.globalAlpha = label.opacity;
  context.fillText(label.text, 0, 0);
  context.restore();
}

export function createContactPen(THREE, layout) {
  const ink = createContactInk(layout);
  const canvas = document.createElement('canvas');
  canvas.width = layout.width;
  canvas.height = layout.height;
  const context = canvas.getContext('2d');
  context.lineCap = 'round';
  context.lineJoin = 'round';
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  // No private RAF/listeners/timers. The studio schedules only a finite active pass.
  return {
    texture, seed: ink.seed,
    reset() {
      ink.reset();
      context.clearRect(0, 0, canvas.width, canvas.height);
      texture.needsUpdate = true;
    },
    get active() { return ink.active; },
    get drawnLength() { return ink.drawnLength; },
    update(seconds) {
      const changed = ink.step(seconds,
        (stroke, a, b) => paintStroke(context, stroke, a, b),
        label => paintLabel(context, label));
      if (changed) {
        clearHoles(context, ink.holes);
        texture.needsUpdate = true;
      }
      return changed;
    },
  };
}
