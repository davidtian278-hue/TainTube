(function () {
  const root = document.getElementById("view-exams");
  const archive = "#exams";
  const courseIndex = "assets/exams/courses.json";
  const showDifficultyRatings = false;
  const difficultyIndex = "assets/exams/difficulty.json";
  const difficultyDimensions = [
    ["conceptual", "Conceptual"],
    ["memorization", "Memorization"],
    ["arithmetic", "Arithmetic"]
  ];
  const vendor = new URL("../assets/vendor/pdfjs/", document.currentScript.src);
  const exportModule = new URL("./exam-export.js?v=20261218-question-work", document.currentScript.src);
  const options = { white: "White", paper: "Engineering paper", blueprint: "Blueprint paper", dark: "Black" };
  const storagePrefix = "taintube.exam.";
  const exportWorkLabel = "Export my work";
  const zoomLevels = [75, 90, 100, 115, 125, 150, 175, 200, 250, 300];
  const penSizes = { Fine: .8, Medium: 1.5, Thick: 2.8, Bold: 4.5 };
  const penColors = { default: "Default", black: "Black", red: "Red", blue: "Blue", purple: "Purple", orange: "Orange", white: "White" };
  const hexPenColor = /^#[0-9a-f]{6}$/i;
  const legacyPenWidth = 2.8;
  const feedbackInkClearance = 12;
  const drawingHoldMs = 300;
  const axisSnapSlope = Math.tan(2 * Math.PI / 180);
  const indexes = new Map();
  const pendingAttemptWrites = new Map();
  let pdfLibrary;
  let active;
  let routeVersion = 0;
  let examTourSeen = read("tourSeen", false);
  let stylusDetected = false;

  function read(key, fallback) {
    if (pendingAttemptWrites.has(key)) return pendingAttemptWrites.get(key) ?? fallback;
    try { return JSON.parse(localStorage.getItem(storagePrefix + key)) ?? fallback; }
    catch { return fallback; }
  }

  function save(key, value) {
    try {
      localStorage.setItem(storagePrefix + key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  }

  function paintPenColor(element, color) {
    element.dataset.penColor = color;
    if (hexPenColor.test(color)) element.style.setProperty("--exam-pen-color", color);
    else element.style.removeProperty("--exam-pen-color");
  }

  function isIPad() {
    return /iPad/i.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  }

  function hasPdfShare() {
    return isIPad() && typeof navigator.share === "function" && typeof navigator.canShare === "function";
  }

  function usesTabletInput() {
    const { userAgent, maxTouchPoints } = navigator;
    if (isIPad()) return true;
    if (/Android/i.test(userAgent) && !/Mobile/i.test(userAgent)) return true;
    return maxTouchPoints > 0 && matchMedia("(pointer: coarse)").matches &&
      Math.min(screen.width, screen.height) >= 600;
  }

  function make(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  function link(label, href, className) {
    const element = make("a", className, label);
    element.href = href;
    return element;
  }

  function button(label, action, className) {
    const element = make("button", className, label);
    element.type = "button";
    element.addEventListener("click", action);
    return element;
  }

  function pressed(element, value) {
    element.setAttribute("aria-pressed", String(Boolean(value)));
  }

  function pdfScale(width, height, pixelWidth) {
    // Keep high-DPI pages within a practical canvas size.
    return Math.min(pixelWidth / width, Math.sqrt(8_000_000 / (width * height)), 4096 / Math.max(width, height));
  }

  function positionPdfBox(element, [x0, y0, x1, y1], [left, top, right, bottom]) {
    element.style.left = (x0 - left) / (right - left) * 100 + "%";
    element.style.top = (y0 - top) / (bottom - top) * 100 + "%";
    element.style.width = (x1 - x0) / (right - left) * 100 + "%";
    element.style.height = (y1 - y0) / (bottom - top) * 100 + "%";
  }

  function smoothInkPoints(points, strength) {
    if (!strength || points.length < 3) return points;
    let result = points;
    const extra = Math.max(0, (strength - 35) / 65);
    if (extra) {
      const distances = [0];
      const xTotals = [0];
      const yTotals = [0];
      for (const [i, [x, y]] of points.entries()) {
        const [previousX, previousY] = points[i - 1] ?? points[i];
        distances.push(distances[i] + Math.hypot(x - previousX, y - previousY));
        xTotals.push(xTotals[i] + x);
        yTotals.push(yTotals[i] + y);
      }
      const total = distances.at(-1);
      let left = 0;
      let right = 0;
      result = points.map(([x, y], i) => {
        if (!i || i === points.length - 1) return points[i];
        const distance = distances[i + 1];
        const radius = Math.min(18 * extra, distance, total - distance);
        while (left < i && distances[left + 1] < distance - radius) left++;
        while (right + 1 < points.length && distances[right + 2] <= distance + radius) right++;
        const samples = right - left + 1;
        return [
          x + ((xTotals[right + 1] - xTotals[left]) / samples - x) * extra,
          y + ((yTotals[right + 1] - yTotals[left]) / samples - y) * extra
        ];
      });
    }
    // Round corners without moving the first or last point of the stroke.
    const rounding = Math.min(1, strength / 35);
    for (let pass = 0; pass < 2; pass++) {
      const rounded = [result[0]];
      for (let i = 1; i < result.length; i++) {
        const [x, y] = result[i - 1];
        const [nextX, nextY] = result[i];
        const dx = nextX - x;
        const dy = nextY - y;
        const fraction = Math.min(.25 * rounding, (3 + 4 * extra) * rounding / Math.hypot(dx, dy));
        rounded.push([x + dx * fraction, y + dy * fraction], [nextX - dx * fraction, nextY - dy * fraction]);
      }
      rounded.push(result.at(-1));
      result = rounded;
    }
    return result.map(point => point.map(value => Math.round(value * 100) / 100));
  }

  function strokeTouches(points, [x, y], radius) {
    return points.some(([endX, endY], i) => {
      const [startX, startY] = points[Math.max(0, i - 1)];
      const dx = endX - startX;
      const dy = endY - startY;
      const lengthSquared = dx * dx + dy * dy;
      const fraction = lengthSquared
        ? Math.max(0, Math.min(1, ((x - startX) * dx + (y - startY) * dy) / lengthSquared))
        : 0;
      return Math.hypot(x - startX - fraction * dx, y - startY - fraction * dy) <= radius;
    });
  }

  function circledChoice(page, points, pixelsPerPoint) {
    if (points.length < 8 || !page.hotspots.length) return null;
    const xs = points.map(point => point[0]);
    const ys = points.map(point => point[1]);
    const width = Math.max(...xs) - Math.min(...xs);
    const height = Math.max(...ys) - Math.min(...ys);
    const shortSide = Math.min(width, height) * pixelsPerPoint;
    if (shortSide < 10) return null;

    let area = 0;
    for (let i = 0; i < points.length; i++) {
      const j = (i + 1) % points.length;
      area += xs[i] * ys[j] - xs[j] * ys[i];
    }
    if (Math.abs(area) < .75 * width * height) return null;

    const loopsAroundCenter = ([left, top, right, bottom]) => {
      const x = (left + right) / 2;
      const y = (top + bottom) / 2;
      let inside = false;
      let turn = 0;
      for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        if ((ys[i] > y) !== (ys[j] > y) &&
            x < xs[i] + (xs[j] - xs[i]) * (y - ys[i]) / (ys[j] - ys[i])) inside = !inside;
        if (i === 0) continue;
        const ax = xs[j] - x;
        const ay = ys[j] - y;
        const bx = xs[i] - x;
        const by = ys[i] - y;
        turn += Math.atan2(ax * by - ay * bx, ax * bx + ay * by);
      }
      // Measure the drawn turn without the artificial closing segment.
      // A loop can overrun its starting point or end with an inward tail.
      return inside && Math.abs(turn) >= 7 * Math.PI / 4;
    };
    const enclosed = page.hotspots.filter(choice => loopsAroundCenter(choice.marker) || loopsAroundCenter(choice.target));
    return enclosed.length === 1 ? enclosed[0] : null;
  }

  function isRoughlyStraight(points, pixelsPerPoint, minLength = 30) {
    const [startX, startY] = points[0];
    const [endX, endY] = points.at(-1);
    const dx = endX - startX;
    const dy = endY - startY;
    const length = Math.hypot(dx, dy);
    if (length * pixelsPerPoint < minLength) return false;
    const tolerance = Math.min(14 / pixelsPerPoint, Math.max(4 / pixelsPerPoint, length * .08));
    let travel = 0;
    for (let i = 1; i < points.length; i++) {
      const [x, y] = points[i];
      const offset = Math.abs((x - startX) * dy - (y - startY) * dx) / length;
      if (offset > tolerance) return false;
      travel += Math.hypot(x - points[i - 1][0], y - points[i - 1][1]);
      if (travel > length * 1.2) return false;
    }
    return true;
  }

  function answerSlash(page, points, pixelsPerPoint) {
    if (points.length < 2 || !page.hotspots.length || !isRoughlyStraight(points, pixelsPerPoint, 8)) return null;
    const start = points[0];
    const end = points.at(-1);
    const dx = end[0] - start[0];
    const dy = end[1] - start[1];
    if (Math.min(Math.abs(dx), Math.abs(dy)) * pixelsPerPoint < 2.5 ||
        Math.min(Math.abs(dx), Math.abs(dy)) < Math.max(Math.abs(dx), Math.abs(dy)) * .2) return null;
    return { start, dx, dy };
  }

  function crossedAnswer(page, first, second, pixelsPerPoint) {
    if (Math.sign(first.dx * first.dy) === Math.sign(second.dx * second.dy)) return null;
    const determinant = first.dx * second.dy - first.dy * second.dx;
    const xOffset = second.start[0] - first.start[0];
    const yOffset = second.start[1] - first.start[1];
    const t = (xOffset * second.dy - yOffset * second.dx) / determinant;
    const u = (xOffset * first.dy - yOffset * first.dx) / determinant;
    // Require both strokes to pass through the crossing, so a V stays as ink.
    if (t < .08 || t > .92 || u < .08 || u > .92) return null;
    const x = first.start[0] + t * first.dx;
    const y = first.start[1] + t * first.dy;
    const inside = ([left, top, right, bottom], margin = 0) =>
      x >= left - margin && x <= right + margin && y >= top - margin && y <= bottom + margin;
    const markers = page.hotspots.filter(({ marker }) => inside(marker, 2 / pixelsPerPoint));
    if (markers.length) return markers.length === 1 ? markers[0] : null;
    const targets = page.hotspots.filter(({ target }) => inside(target));
    return targets.length === 1 ? targets[0] : null;
  }

  function snapLineEndpoint(start, end) {
    const dx = Math.abs(end[0] - start[0]);
    const dy = Math.abs(end[1] - start[1]);
    if (dy <= dx * axisSnapSlope) return [end[0], start[1]];
    if (dx <= dy * axisSnapSlope) return [start[0], end[1]];
    return end;
  }

  function scribbleSweeps(points, pixelsPerPoint) {
    if (points.length < 4) return [];
    let best = [];
    // A diagonal scribble can look like a square on the page's x/y axes.
    for (let degrees = 0; degrees < 180; degrees += 30) {
      const angle = degrees * Math.PI / 180;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const projected = points.map(([x, y]) => x * cos + y * sin);
      const width = (Math.max(...projected) - Math.min(...projected)) * pixelsPerPoint;
      if (width < 11) continue;
      const step = Math.max(5, Math.min(22, width * .25)) / pixelsPerPoint;
      const sweeps = backAndForthSweeps(points, projected, step);
      if (sweeps.length > best.length) best = sweeps;
    }
    return best.length >= 3 ? best : [];
  }

  function backAndForthSweeps(points, projected, step) {
    const sweeps = [];
    let start = 0;
    let peak = 0;
    let direction = 0;
    for (let i = 1; i < points.length; i++) {
      const value = projected[i];
      if (!direction) {
        const distance = value - projected[start];
        if (Math.abs(distance) < step) continue;
        direction = Math.sign(distance);
        peak = i;
      } else if (direction * (value - projected[peak]) >= 0) {
        peak = i;
      } else if (direction * (projected[peak] - value) >= step) {
        sweeps.push([start, peak]);
        start = peak;
        peak = i;
        direction = -direction;
      }
    }
    if (direction && Math.abs(projected[peak] - projected[start]) >= step) {
      sweeps.push([start, peak]);
    }
    // Look for overlapping passes that reverse direction along the page.
    // The gesture can move down several lines as long as each pass reverses.
    const deltas = sweeps.map(([a, b]) => [points[b][0] - points[a][0], points[b][1] - points[a][1]]);
    const reverses = ([ax, ay], [bx, by]) =>
      ax * bx + ay * by <= -.5 * Math.hypot(ax, ay) * Math.hypot(bx, by);
    const repeated = new Set();
    for (let i = 0; i + 2 < sweeps.length; i++) {
      if (!reverses(deltas[i], deltas[i + 1]) || !reverses(deltas[i + 1], deltas[i + 2])) continue;
      const adjacent = sweeps.slice(i, i + 3);
      const left = Math.max(...adjacent.map(([a, b]) => Math.min(projected[a], projected[b])));
      const right = Math.min(...adjacent.map(([a, b]) => Math.max(projected[a], projected[b])));
      if (right - left >= step / 2) {
        repeated.add(i).add(i + 1).add(i + 2);
      }
    }
    return sweeps.filter((_, i) => repeated.has(i)).map(([a, b]) => points.slice(a, b + 1));
  }

  function scribbleHits(stroke, sweeps, pixelsPerPoint, requiredHits) {
    const points = stroke.points ?? stroke;
    const sampleSpacing = 5 / pixelsPerPoint;
    const radius = 7 / pixelsPerPoint + (stroke.width ?? legacyPenWidth) / 2;
    let hits = 0;
    for (const sweep of sweeps) {
      const hit = sweep.some((point, index) => {
        if (!index) return strokeTouches(points, point, radius);
        const previous = sweep[index - 1];
        const steps = Math.ceil(Math.hypot(point[0] - previous[0], point[1] - previous[1]) / sampleSpacing);
        for (let i = 1; i <= steps; i++) {
          const sample = previous.map((value, axis) => value + (point[axis] - value) * i / steps);
          if (strokeTouches(points, sample, radius)) return true;
        }
        return false;
      });
      if (hit && ++hits >= requiredHits) return true;
    }
    return false;
  }

  function scribbleOutline(points) {
    const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const half = ordered => {
      const boundary = [];
      for (const point of ordered) {
        while (boundary.length >= 2) {
          const [ax, ay] = boundary.at(-2);
          const [bx, by] = boundary.at(-1);
          if ((bx - ax) * (point[1] - ay) > (by - ay) * (point[0] - ax)) break;
          boundary.pop();
        }
        boundary.push(point);
      }
      return boundary.slice(0, -1);
    };
    return [...half(sorted), ...half(sorted.reverse())];
  }

  function scribbleFillRegions(sweeps) {
    // Fill the outer outline of a back-and-forth gesture, including gaps
    // left by uneven passes. Keep separate runs from bridging empty space.
    const runs = [];
    for (let i = 0; i < sweeps.length; i++) {
      const sweep = sweeps[i];
      if (i && sweeps[i - 1].at(-1) === sweep[0]) runs.at(-1).push(...sweep.slice(1));
      else runs.push([...sweep]);
    }
    return runs.map(scribbleOutline).filter(outline => outline.length >= 3).map(outline =>
      outline.map(([x, y], i) => {
        const [nextX, nextY] = outline[(i + 1) % outline.length];
        const length = Math.hypot(nextX - x, nextY - y);
        return { x, y, nx: (y - nextY) / length, ny: (nextX - x) / length };
      }));
  }

  function segmentTouchesScribble(start, end, region, padding) {
    // Clip the segment to the padded outline. Both ends can be outside
    // while the middle crosses the eraser area.
    let enter = 0;
    let exit = 1;
    for (const { x, y, nx, ny } of region) {
      const from = (start[0] - x) * nx + (start[1] - y) * ny + padding;
      const to = (end[0] - x) * nx + (end[1] - y) * ny + padding;
      if (from < 0 && to < 0) return false;
      if (from < 0) enter = Math.max(enter, from / (from - to));
      else if (to < 0) exit = Math.min(exit, from / (from - to));
      if (enter > exit) return false;
    }
    return true;
  }

  function strokeInsideScribble(stroke, regions, pixelsPerPoint) {
    const points = stroke.points ?? stroke;
    const padding = 9 / pixelsPerPoint + (stroke.width ?? legacyPenWidth) / 2;
    return regions.some(region => points.some((end, i) =>
      segmentTouchesScribble(points[i - 1] ?? end, end, region, padding)));
  }

  function inkBounds(points) {
    return points.reduce(({ left, right, top, bottom }, [x, y]) => ({
      left: Math.min(left, x), right: Math.max(right, x), top: Math.min(top, y), bottom: Math.max(bottom, y)
    }), { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity });
  }

  function enclosedByLasso([x, y], outline) {
    let inside = false;
    for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
      const [ax, ay] = outline[j];
      const [bx, by] = outline[i];
      if ((ay > y) !== (by > y) && x < ax + (bx - ax) * (y - ay) / (by - ay)) inside = !inside;
    }
    return inside;
  }

  function segmentsCross(start, end, a, b) {
    const side = ([ax, ay], [bx, by], [x, y]) => (bx - ax) * (y - ay) - (by - ay) * (x - ax);
    return side(start, end, a) * side(start, end, b) < 0 && side(a, b, start) * side(a, b, end) < 0;
  }

  function lassoTouchesStroke(stroke, outline, bounds) {
    const points = stroke.points ?? stroke;
    const ink = inkBounds(points);
    if (ink.right < bounds.left || ink.left > bounds.right || ink.bottom < bounds.top || ink.top > bounds.bottom) return false;
    return points.some((end, i) => {
      if (enclosedByLasso(end, outline)) return true;
      if (!i) return false;
      const start = points[i - 1];
      return outline.some((b, j) => {
        const a = outline[(j + outline.length - 1) % outline.length];
        return segmentsCross(start, end, a, b);
      });
    });
  }

  function referenceSheet({ title, pdf, preview, alt }) {
    const full = link("Open PDF ↗", pdf, "exam-original");
    full.target = "_blank";
    full.rel = "noopener";

    const panel = make("section", "exam-reference-sheet");
    if (typeof panel.showPopover !== "function") {
      full.textContent = title + " (PDF) ↗";
      full.className = "exam-button exam-reference-toggle";
      return full;
    }
    panel.setAttribute("popover", "auto");
    panel.setAttribute("aria-label", title);

    const toggle = make("button", "exam-button exam-reference-toggle", title);
    toggle.type = "button";
    toggle.popoverTargetElement = panel;

    const close = button("Close", () => panel.hidePopover(), "exam-button");
    const heading = make("div", "exam-reference-heading");
    heading.append(make("h2", "", title), full, close);
    const image = make("img", "exam-reference-preview");
    image.src = preview;
    image.alt = alt ?? (title + " with 19 formulas. The PDF contains selectable text.");
    image.loading = "lazy";
    image.width = 980;
    if (!alt) image.height = 1302;
    else image.style.height = "auto";
    panel.append(heading, image);

    const group = make("div", "exam-reference");
    group.append(toggle, panel);
    return group;
  }

  function visibleTheme() {
    const saved = read("theme", "white");
    return Object.hasOwn(options, saved) ? saved : "white";
  }

  function themeField() {
    const swatches = make("div", "exam-color-options");
    swatches.setAttribute("role", "group");
    swatches.setAttribute("aria-label", "Site color");
    const label = make("span", "exam-color-label", "Site color");
    label.setAttribute("aria-hidden", "true");
    swatches.append(label);
    const selected = visibleTheme();
    for (const [id, name] of Object.entries(options)) {
      const choice = button("", () => {
        document.documentElement.dataset.examTheme = id;
        save("theme", id);
        for (const item of swatches.querySelectorAll("button")) pressed(item, item === choice);
      }, "exam-color-option");
      choice.dataset.color = id;
      choice.title = name;
      choice.setAttribute("aria-label", name);
      pressed(choice, id === selected);
      swatches.append(choice);
    }
    return swatches;
  }

  function pdfjs() {
    pdfLibrary ??= import(new URL("build/pdf.min.mjs", vendor)).then(library => {
      library.GlobalWorkerOptions.workerSrc = new URL("build/pdf.worker.min.mjs", vendor).href;
      return library;
    }).catch(error => {
      pdfLibrary = undefined;
      throw error;
    });
    return pdfLibrary;
  }

  function paintMath(container, output = "htmlAndMathml") {
    window.renderMathInElement?.(container, {
      delimiters: [{ left: "\\(", right: "\\)", display: false }, { left: "\\[", right: "\\]", display: true }],
      output,
      throwOnError: false
    });
  }

  function pdfText(blocks, id) {
    // Keep the transcript in the reading order even when the canvas is offscreen.
    const text = make("span", "exam-sr-only");
    text.id = id;
    text.textContent = blocks.map(part => typeof part === "string" ? part :
      part.alt ?? "Image excerpt from the original PDF.").join(" ");
    paintMath(text, "mathml");
    return text;
  }

  const cKeywords = new Set([
    "auto", "break", "case", "char", "const", "continue", "default", "do",
    "double", "else", "enum", "extern", "float", "for", "goto", "if",
    "inline", "int", "long", "register", "restrict", "return", "short",
    "signed", "sizeof", "static", "struct", "switch", "typedef", "union",
    "unsigned", "void", "volatile", "while", "_Bool", "bool", "true",
    "false", "NULL", "EOF"
  ]);

  function tokenizeCLines(source) {
    const lines = [[]];
    const push = (type, text) => {
      if (!text) return;
      const parts = text.split("\n");
      for (let i = 0; i < parts.length; i++) {
        if (i > 0) lines.push([]);
        if (parts[i]) lines.at(-1).push([type, parts[i]]);
      }
    };
    let i = 0;
    const n = source.length;
    while (i < n) {
      const ch = source[i];
      if (ch === "\n") {
        lines.push([]);
        i++;
        continue;
      }
      if (ch === " " || ch === "\t" || ch === "\r") {
        let j = i + 1;
        while (j < n && (source[j] === " " || source[j] === "\t" || source[j] === "\r")) j++;
        push("", source.slice(i, j));
        i = j;
        continue;
      }
      if (ch === "/" && source[i + 1] === "/") {
        const nl = source.indexOf("\n", i);
        const end = nl === -1 ? n : nl;
        push("com", source.slice(i, end));
        i = end;
        continue;
      }
      if (ch === "/" && source[i + 1] === "*") {
        const close = source.indexOf("*/", i + 2);
        const end = close === -1 ? n : close + 2;
        push("com", source.slice(i, end));
        i = end;
        continue;
      }
      if (ch === "#") {
        const prev = lines.at(-1);
        if (prev.every(([t]) => !t)) {
          let j = i + 1;
          while (j < n && /[a-zA-Z_]/.test(source[j])) j++;
          const directive = source.slice(i, j);
          push("kw", directive);
          i = j;
          if (directive === "#include") {
            let k = i;
            while (k < n && (source[k] === " " || source[k] === "\t")) k++;
            if (source[k] === "<") {
              const gt = source.indexOf(">", k + 1);
              if (gt !== -1 && !source.slice(k, gt).includes("\n")) {
                push("", source.slice(i, gt + 1));
                i = gt + 1;
              }
            }
          }
          continue;
        }
      }
      if (ch === '"' || ch === "'") {
        const quote = ch;
        let j = i + 1;
        while (j < n) {
          if (source[j] === "\\" && j + 1 < n) {
            j += 2;
            continue;
          }
          if (source[j] === quote || source[j] === "\n") {
            if (source[j] === quote) j++;
            break;
          }
          j++;
        }
        const raw = source.slice(i, j);
        let p = 0;
        let strStart = 0;
        const flushStr = end => {
          if (end > strStart) push("str", raw.slice(strStart, end));
        };
        if (raw.startsWith(quote)) p = 1;
        const limit = raw.endsWith(quote) && raw.length > p ? raw.length - 1 : raw.length;
        while (p < limit) {
          if (raw[p] === "\\") {
            flushStr(p);
            const esc = raw.slice(p, limit).match(/^\\(?:x[0-9a-fA-F]{1,2}|[0-7]{1,3}|.)/);
            const step = esc ? esc[0].length : 1;
            push("esc", raw.slice(p, p + step));
            p += step;
            strStart = p;
            continue;
          }
          if (quote === '"' && raw[p] === "%") {
            const fmt = raw.slice(p, limit).match(/^%(?:[-+#0]*(?:\*|\d+)?(?:\.(?:\*|\d+))?(?:hh|h|ll|l|j|z|t|L)?[diuoxXfFeEgGaAcspn]|%)/);
            if (fmt) {
              flushStr(p);
              push("esc", fmt[0]);
              p += fmt[0].length;
              strStart = p;
              continue;
            }
          }
          p++;
        }
        flushStr(raw.length);
        i = j;
        continue;
      }
      if (/[0-9]/.test(ch) || (ch === "." && /[0-9]/.test(source[i + 1] ?? ""))) {
        const m = source.slice(i).match(/^(?:0[xX][0-9a-fA-F]+[uUlL]*|\d+(?:\.\d+)?(?:[eE][+-]?\d+)?[fFlLuU]*|\.\d+(?:[eE][+-]?\d+)?[fFlLuU]*)/);
        if (m) {
          push("num", m[0]);
          i += m[0].length;
          continue;
        }
      }
      if (/[a-zA-Z_]/.test(ch)) {
        let j = i + 1;
        while (j < n && /[a-zA-Z0-9_]/.test(source[j])) j++;
        const word = source.slice(i, j);
        let type = cKeywords.has(word) ? "kw" : "";
        if (!type) {
          let k = j;
          while (k < n && (source[k] === " " || source[k] === "\t")) k++;
          if (source[k] === "(") type = "fn";
        }
        push(type, word);
        i = j;
        continue;
      }
      const op2 = source.slice(i, i + 2);
      if (["->", "++", "--", "&&", "||", "==", "!=", "<=", ">=", "+=", "-=", "*=", "/=", "%=", "<<", ">>"].includes(op2)) {
        push("op", op2);
        i += 2;
        continue;
      }
      if ("+-*/%=<>!&|^~?:;,.()[]{}".includes(ch)) {
        push("op", ch);
        i++;
        continue;
      }
      push("", ch);
      i++;
    }
    return lines;
  }

  function buildCodeBlock(part) {
    const source = part.code ?? "";
    const lang = part.lang ?? "";
    const hasGutter = Boolean(part.gutter);
    if (!lang && !hasGutter) {
      const pre = make("pre", "exam-code");
      pre.append(make("code", "", source));
      return pre;
    }
    const wrapper = make("div", "exam-code exam-code-editor");
    if (hasGutter) wrapper.dataset.gutter = "true";
    const scroller = make("div", "exam-code-scroller");
    const layout = make("div", "exam-code-layout");
    const gutter = hasGutter ? make("div", "exam-code-gutter") : null;
    if (gutter) gutter.setAttribute("aria-hidden", "true");
    const pre = make("pre", "exam-code-pre");
    const code = make("code", "exam-code-lines");
    const tokenLines = lang === "c"
      ? tokenizeCLines(source)
      : source.split("\n").map(line => line ? [["", line]] : []);
    const lnEls = [];
    const lineEls = [];

    for (let idx = 0; idx < tokenLines.length; idx++) {
      const num = idx + 1;
      if (gutter) {
        const ln = make("span", "exam-code-ln", String(num));
        ln.dataset.line = String(num);
        gutter.append(ln);
        lnEls.push(ln);
      }
      const lineEl = make("span", "exam-code-line");
      lineEl.dataset.line = String(num);
      for (const [tokType, tokText] of tokenLines[idx]) {
        if (tokType) lineEl.append(make("span", "tok-" + tokType, tokText));
        else lineEl.append(document.createTextNode(tokText));
      }
      code.append(lineEl);
      lineEls.push(lineEl);
    }

    pre.append(code);
    if (gutter) layout.append(gutter, pre);
    else layout.append(pre);
    scroller.append(layout);
    wrapper.append(scroller);

    let activeIndex = -1;
    const pinned = new Set();
    const syncLines = () => {
      for (let i = 0; i < lineEls.length; i++) {
        const isActive = i === activeIndex;
        const isPinned = pinned.has(i);
        lineEls[i].classList.toggle("is-active", isActive);
        lineEls[i].classList.toggle("is-pinned", isPinned);
        if (lnEls[i]) {
          lnEls[i].classList.toggle("is-active", isActive);
          lnEls[i].classList.toggle("is-pinned", isPinned);
        }
      }
    };

    wrapper.addEventListener("click", event => {
      if (event.target.closest(".exam-answer")) return;
      const ln = event.target.closest(".exam-code-ln");
      const lineEl = event.target.closest(".exam-code-line");
      if (ln) {
        const idx = Number(ln.dataset.line) - 1;
        if (pinned.has(idx)) pinned.delete(idx);
        else pinned.add(idx);
        activeIndex = idx;
        syncLines();
        return;
      }
      if (!lineEl) return;
      const sel = window.getSelection();
      if (sel && !sel.isCollapsed && sel.toString().length > 0 && wrapper.contains(sel.anchorNode)) return;
      const idx = Number(lineEl.dataset.line) - 1;
      if (event.shiftKey || event.ctrlKey || event.metaKey) {
        if (pinned.has(idx)) pinned.delete(idx);
        else pinned.add(idx);
        activeIndex = idx;
      } else {
        activeIndex = activeIndex === idx ? -1 : idx;
      }
      syncLines();
    });

    scroller.addEventListener("keydown", event => {
      if (event.target.closest(".exam-answer")) return;
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        event.stopPropagation();
        if (activeIndex === -1) activeIndex = event.key === "ArrowDown" ? 0 : lineEls.length - 1;
        else activeIndex = Math.max(0, Math.min(lineEls.length - 1, activeIndex + (event.key === "ArrowDown" ? 1 : -1)));
        syncLines();
      } else if (event.key === "Escape" && (activeIndex !== -1 || pinned.size)) {
        event.preventDefault();
        event.stopPropagation();
        activeIndex = -1;
        pinned.clear();
        syncLines();
      }
    });

    return wrapper;
  }

  function describeChoice(select, question, label, content, compact = false) {
    const id = "exam-answer-" + question.n + "-" + label;
    const status = make("span", "exam-sr-only");
    status.id = id + (compact ? "-button-status" : "-status");
    select.append(status);
    if (content) content.id = id;
    const hasDescription = content || (compact && document.getElementById(id));
    select.setAttribute("aria-describedby", hasDescription ? status.id + " " + id : status.id);
    return status;
  }

  function index(path) {
    if (!indexes.has(path)) {
      indexes.set(path, fetch(path, { cache: "no-cache" }).then(response => {
        if (!response.ok) throw new Error("Exam index returned HTTP " + response.status);
        return response.json();
      }).catch(error => {
        indexes.delete(path);
        throw error;
      }));
    }
    return indexes.get(path);
  }

  function subjectUrl(subject) { return archive + "/" + subject.slug; }
  function studyUrl(subject) { return subjectUrl(subject) + "/study"; }
  function randomUrl(subject) { return subjectUrl(subject) + "/random"; }
  function examUrl(subject, exam) { return subjectUrl(subject) + "/" + exam.id; }
  function examSourceUrl(exam) {
    return exam.sourceUrl || (exam.pdf ? "https://www.math.purdue.edu/academic/courses/past-exams/" + exam.id + ".pdf" : "");
  }
  function subjectName(subject) { return subject.readerTitle ?? subject.title; }
  function courseNumber(subject) { return subject.course.replace(/^([A-Z]+)(\d)/, "$1 $2"); }
  function questionLabel(question) { return question?.label ?? String(question?.n ?? ""); }

  function hasTopics(subject) {
    return Boolean(subject.studyManifest || subject.conceptsManifest);
  }

  async function studyUnits(subject, exams) {
    if (subject.studyManifest) return index(subject.studyManifest);
    // The Linear Algebra archive already groups problem IDs by course unit.
    // The two scanned midterms have written questions outside that PDF index.
    const extra = new Map();
    for (const exam of exams) {
      for (const question of exam.questions) {
        if (!question.studyTopic) continue;
        if (!extra.has(question.studyTopic)) extra.set(question.studyTopic, []);
        extra.get(question.studyTopic).push([exam.id, question.n]);
      }
    }
    const units = new Map();
    for (const concept of await index(subject.conceptsManifest)) {
      if (!concept.problemIds.length && !extra.has(concept.id)) continue;
      if (!units.has(concept.unit)) {
        units.set(concept.unit, { n: units.size + 1, title: concept.unit, topics: [] });
      }
      const questions = concept.problemIds.map(id => {
        const [examId, number] = id.split("-p");
        return [examId, Number(number)];
      });
      questions.push(...(extra.get(concept.id) ?? []));
      units.get(concept.unit).topics.push({ id: concept.id, title: concept.label, questions });
    }
    return [...units.values()];
  }

  function archiveHeader(title, subtitle, back, showTheme = true) {
    const header = make("div", "exam-header");
    const heading = make("div");
    if (back) heading.append(link(back.label, back.href, "exam-back"));
    heading.append(make("h1", "page-title", title), make("p", "exam-subtitle", subtitle));
    header.append(heading);
    if (showTheme) header.append(themeField());
    return header;
  }

  function answerKeyNote(provenance) {
    if (!provenance) return null;
    if (provenance.kind === "unofficial") {
      return make("p", "exam-key-note", "Unofficial answer key compiled for TainTube. It may contain errors.");
    }
    if (provenance.kind === "transcribed") {
      const note = make("p", "exam-key-note", "This key was transcribed from the original scan.");
      if (provenance.pdf) {
        const scan = link("View original answer key ↗", provenance.pdf, "exam-original");
        scan.target = "_blank";
        scan.rel = "noopener";
        note.append(" ", scan);
      }
      return note;
    }
    if (provenance.kind === "boilerexams") {
      return make("p", "exam-key-note", "Answer keys come from Boilerexams practice statistics for these Purdue CS 15900 problems.");
    }
    return null;
  }

  function examTimeLimit(exam) {
    return (exam.type === "Final" ? 2 : 1) * 60 * 60 * 1000;
  }

  function hasExamAttempt(exam) {
    const scraps = read(exam.id + ".scrapPages", 0);
    return Boolean(read(exam.id + ".timer", null) || read(exam.id + ".submission", null) || (Array.isArray(scraps) ? scraps.length : scraps) ||
      Object.values(read(exam.id, {})).some(record =>
        record.answer?.trim() || record.bookmark || record.strikes?.length || record.ink?.length) ||
      [".drawings", ".questionDrawings"].some(suffix =>
        Object.values(read(exam.id + suffix, {})).some(strokes => strokes.length)));
  }

  function examTourSteps(session) {
    const { subject, exam, mode, startTimerAfterTour, hasPdf, hasQuestionView, manualAnswerSheet } = session;
    const hasQuestions = Boolean(exam.questions.length || exam.answerSheet?.length);
    const hasMarkers = exam.questions.some(question => question.choices.some(choice => choice.marker));
    const tablet = usesTabletInput();
    const steps = [
      {
        title: hasQuestionView && hasPdf ? "Switch between exam views" : hasQuestionView ? "Question-by-question view" : "Read the exam PDF",
        target: ".exam-modes",
        text: hasQuestionView && hasPdf
          ? "Use Scrollable PDF to work on the original pages or insert scrap pages. Use Question by question to focus on one problem at a time. Your answers carry over between views."
          : hasQuestionView
            ? "Focus on one problem at a time, cross out choices, and use the Question numbers to switch between problems."
            : "Scroll through the original exam pages. Use the controls in the sidebar to record answers."
      }
    ];
    steps.push({
        title: tablet ? "Take it like a paper exam" : "Write on the exam",
        target: ".exam-draw-controls",
        text: (tablet
          ? "With Pen only on, write with your stylus and scroll with your finger."
          : "Turn on Draw to write with a mouse or stylus.") +
          (hasMarkers || mode === "question" ? " Tap an answer once with your pen or circle its letter to select it. Draw an X to cross it out." : "") +
          " Draw toggles drawing on and off. Tap the dot and caret to open Pen settings. Motion smoothing applies to new strokes."
      });
    if (mode === "pdf") {
      steps.push({
        title: "Insert a scrap page",
        target: ".exam-insert-scrap",
        text: "Tap Insert scrap page to add a blank page after the exam page you’re viewing. It stays there when you return or export your work."
      });
    }
    if (hasQuestions) {
      steps.push({
        title: manualAnswerSheet ? "Record your answers" : "Find questions and save your place",
        target: manualAnswerSheet ? ".exam-manual-answer-sheet" : ".exam-actions",
        text: manualAnswerSheet
          ? "Use the answer sheet to record your choices for this scan. Open Questions & tools on a smaller screen to add more questions."
          : "Use the question numbers to jump around. Bookmark a question you want to come back to." +
            " On a smaller screen, open Questions & tools to find these controls."
      });
      if (subject.hintsManifest) {
        steps.push({
          title: "Get a hint",
          target: ".exam-hints, .exam-actions",
          text: "Where available, Hint 1 names the topic and Hint 2 helps you get started. Look below Bookmark in Questions & tools."
        });
      }
      if (subject.referenceSheet) {
        steps.push({
          title: "Open exam materials",
          target: ".exam-reference-toggle",
          text: "Open the " + subject.referenceSheet.title + " from the exam controls to check it while you work. On a smaller screen it’s under Questions & tools."
        });
      }
    }
    if (session.timerPanel) steps.push({
      title: "Use the exam timer",
      target: ".exam-timer, .exam-modes",
      text: (startTimerAfterTour ? "Your timer starts when you finish or skip the tour." :
        session.timer ? "The toolbar shows your remaining time." : "Start the timer when you’re ready.") +
        " You can pause and resume it from the toolbar. Timed exams submit automatically when time runs out."
    });
    if (hasQuestions && session.hasPdf) steps.push(
      {
        title: session.instantFeedback ? "Check each answer" : "Submit and review",
        target: ".exam-submission .exam-submission-actions",
        text: (session.instantFeedback
          ? "Your first choice is locked and marked when a key is available. Expand Feedback to check the solution. The exam submits automatically once every selectable or typed answer is filled in."
          : "Submit your answers to see a score when an answer key is available.") +
          (mode === "pdf" ? " Expand the notes beneath the question or page to review the answer." : "")
      },
      {
        title: "Download your work",
        target: ".exam-export-actions",
        text: "Use Export my work anytime for a PDF with your answers, handwriting, and scrap pages. Ink from Question by question goes on labeled pages at the end. Export original PDF gives you the untouched exam."
      }
    );
    else if (hasQuestions) steps.push({
      title: session.instantFeedback ? "Check each answer" : "Submit and review",
      target: ".exam-submission .exam-submission-actions",
      text: session.instantFeedback
        ? "Your first choice is locked and marked when a key is available. Expand Feedback to check the explanation. The exam submits automatically once every answer is filled in."
        : "Submit your answers to see your score and review explanations."
    });
    return steps;
  }

  function showPdfScrollCue(session) {
    const cue = make("div", "exam-tour-scroll-cue");
    cue.setAttribute("aria-hidden", "true");
    cue.append(make("span", "exam-tour-scroll-arrow", "↑"), make("span", "", "Scroll through the PDF"));
    root.append(cue);
    session.live.textContent = "Scroll down to read the rest of the exam.";
    const controller = new AbortController();
    const startY = window.scrollY;
    const dismiss = () => {
      clearTimeout(timeout);
      controller.abort();
      cue.remove();
    };
    const timeout = setTimeout(dismiss, 4000);
    window.addEventListener("scroll", () => {
      if (Math.abs(window.scrollY - startY) >= 12) dismiss();
    }, { passive: true, signal: controller.signal });
    session.life.signal.addEventListener("abort", dismiss, { once: true, signal: controller.signal });
    return dismiss;
  }

  function mountExamTour(header, session, autoOpen) {
    const tour = make("dialog", "exam-tour");
    if (typeof tour.showModal !== "function") return;
    session.tour = tour;
    let steps;
    let step = 0;
    let returnPosition;
    let dismissScrollCue;
    const spotlight = make("div", "exam-tour-spotlight");
    spotlight.setAttribute("aria-hidden", "true");
    const card = make("div", "exam-tour-card");
    const progress = make("p", "exam-tour-progress");
    const heading = make("h2");
    heading.id = "exam-tour-title";
    heading.tabIndex = -1;
    const description = make("p");
    description.id = "exam-tour-description";
    tour.setAttribute("aria-labelledby", heading.id);
    tour.setAttribute("aria-describedby", description.id);
    const position = (reveal = false) => {
      if (!tour.open) return;
      const { clientWidth: width, clientHeight: height } = document.documentElement;
      const margin = 12;
      const selector = steps[step].target;
      const findTarget = () => selector.split(", ").map(name => root.querySelector(name))
        .find(el => el?.getClientRects().length);
      if (reveal && session.mobile.matches && session.tools?.querySelector(selector) && !session.toolsOpen) {
        session.setToolsOpen(true);
      }
      const target = findTarget();
      const sidebar = target && session.sidebar?.contains(target) ? session.sidebar : null;
      if (reveal && target) {
        if (sidebar) {
          const toolbarTop = session.toolbar.getBoundingClientRect().top;
          if (sidebar.getBoundingClientRect().bottom > height && toolbarTop > 0) {
            window.scrollBy({ top: toolbarTop, behavior: "instant" });
          }
          const rect = target.getBoundingClientRect();
          const bounds = sidebar.getBoundingClientRect();
          const mobileBar = sidebar.querySelector(".exam-mobile-bar");
          const contentTop = session.mobile.matches ? mobileBar.getBoundingClientRect().bottom : bounds.top;
          if (rect.top < contentTop || rect.bottom > Math.min(height, bounds.bottom)) {
            sidebar.scrollTop += rect.top - contentTop - 8;
          }
        } else {
          const rect = target.getBoundingClientRect();
          if (rect.top < 0 || rect.bottom > height) target.scrollIntoView({ block: "center", behavior: "instant" });
        }
      }
      const rect = target?.getBoundingClientRect();
      const bounds = sidebar?.getBoundingClientRect();
      const left = Math.max(0, (rect?.left ?? 0) - 5);
      const top = Math.max(0, bounds?.top ?? 0, (rect?.top ?? 0) - 5);
      const right = Math.min(width, (rect?.right ?? 0) + 5);
      const bottom = Math.min(height, bounds?.bottom ?? height, (rect?.bottom ?? 0) + 5);
      const visible = Boolean(rect && bottom > top && right > left);
      spotlight.hidden = !visible;
      tour.classList.toggle("has-spotlight", visible);
      Object.assign(spotlight.style, { left: left + "px", top: top + "px",
        width: right - left + "px", height: bottom - top + "px" });
      card.style.removeProperty("max-height");
      const { offsetWidth: cardWidth, offsetHeight: cardHeight } = card;
      const clampX = x => Math.max(margin, Math.min(x, width - cardWidth - margin));
      const clampY = y => Math.max(margin, Math.min(y, height - cardHeight - margin));
      const centerX = (left + right - cardWidth) / 2;
      const centerY = (top + bottom - cardHeight) / 2;
      const positions = [
        [clampX(centerX), bottom + margin],
        [clampX(centerX), top - margin - cardHeight],
        [left - margin - cardWidth, clampY(centerY)],
        [right + margin, clampY(centerY)]
      ];
      const fits = ([x, y]) => x >= margin && y >= margin &&
        x + cardWidth <= width - margin && y + cardHeight <= height - margin;
      let placement = visible && positions.find(fits);
      if (!placement && visible) {
        const above = top - 2 * margin;
        const below = height - bottom - 2 * margin;
        const available = Math.max(above, below);
        if (available >= 120) {
          card.style.maxHeight = available + "px";
          placement = [clampX(centerX), above >= below ? margin : bottom + margin];
        }
      }
      const [x, y] = placement || [clampX((width - cardWidth) / 2), clampY((height - cardHeight) / 2)];
      card.style.left = x + "px";
      card.style.top = y + "px";
    };
    const render = () => {
      const item = steps[step];
      progress.textContent = "Exam tour · " + (step + 1) + " of " + steps.length;
      heading.textContent = item.title;
      description.textContent = item.text;
      card.scrollTop = 0;
      previous.disabled = step === 0;
      next.textContent = step === steps.length - 1 ? "Done" : "Next";
      if (tour.open) {
        position(true);
        heading.focus({ preventScroll: true });
      }
    };
    const open = () => {
      dismissScrollCue?.();
      steps = examTourSteps(session);
      step = 0;
      returnPosition = { x: window.scrollX, y: window.scrollY, toolsOpen: session.toolsOpen,
        sidebarY: session.sidebar?.scrollTop };
      render();
      tour.showModal();
      position(true);
      heading.focus({ preventScroll: true });
    };
    const previous = button("Back", () => { step--; render(); }, "exam-button");
    const next = button("Next", () => {
      if (step === steps.length - 1) tour.close();
      else { step++; render(); }
    }, "exam-button exam-study-link");
    const footer = make("div", "exam-tour-footer");
    const paging = make("div", "exam-paging");
    paging.append(previous, next);
    footer.append(button("Skip tour", () => tour.close(), "exam-button"), paging);
    card.append(progress, heading, description, footer);
    tour.append(spotlight, card);
    const launcher = button("Exam tour", open, "exam-button");
    launcher.setAttribute("aria-haspopup", "dialog");
    tour.addEventListener("close", () => {
      if (!launcher.isConnected || tour.open) return;
      examTourSeen = true;
      save("tourSeen", true);
      if (session.finishTourPreview) {
        session.finishTourPreview();
        return;
      }
      if (session.startTimerAfterTour) {
        session.startTimerAfterTour = false;
        session.timer = read(session.timerKey, null);
        if (!session.timer) session.beginTimer();
        session.updateTimer();
      }
      if (session.sidebar) {
        session.setToolsOpen(returnPosition.toolsOpen);
        session.sidebar.scrollTop = returnPosition.sidebarY;
      }
      session.scrollAnchorY = returnPosition.y;
      window.scrollTo({ left: returnPosition.x, top: returnPosition.y, behavior: "instant" });
      launcher.focus({ preventScroll: true });
      if (session.mode === "pdf" && session.content.getBoundingClientRect().bottom > window.innerHeight) {
        dismissScrollCue = showPdfScrollCue(session);
      }
    });
    const headerActions = make("div", "exam-header-actions");
    if (header.children[1]) headerActions.append(header.children[1]);
    headerActions.append(launcher);
    header.append(headerActions);
    root.append(tour);
    window.addEventListener("resize", () => position(true), { signal: session.life.signal });
    if (session.finishTourPreview || session.startTimerAfterTour || (autoOpen && !hasSeenExamTour())) open();
  }

  function hasSeenExamTour() {
    return examTourSeen || read("tourSeen", false);
  }

  function showExamStart(subject, exam, previewTour) {
    const url = examUrl(subject, exam);
    const header = archiveHeader(exam.label, subjectName(subject) + " · " + courseNumber(subject),
      { label: "← " + subjectName(subject), href: subjectUrl(subject) });
    const limit = exam.type === "Final" ? "2 hours" : "1 hour";
    const tour = button("Exam tour", previewTour, "exam-button");
    const actions = make("div", "exam-header-actions");
    actions.append(header.lastElementChild, tour);
    header.append(actions);
    const choices = make("nav", "exam-course-modes");
    choices.setAttribute("aria-label", "Exam modes");
    for (const [mode, label, detail] of [
      ["timed", "Start timed exam", limit + " · Get your score after submitting."],
      ["untimed", "Open without timer", "Work at your own pace. Get your score after submitting."],
      ["instant", "Instant feedback", "See answer markings right away and expand Feedback when you’re ready."]
    ]) {
      if (mode === "instant" && !Object.keys(exam.answerKey ?? {}).length) continue;
      const choice = link(label, url + "/" + mode, "exam-course-mode");
      choice.append(make("small", "", detail));
      choices.append(choice);
    }
    const resume = hasExamAttempt(exam)
      ? [link("Resume earlier attempt", url, "exam-back")] : [];
    const missing = exam.unavailableQuestions;
    const notice = missing?.length
      ? [make("p", "exam-source-note", "Questions " + missing.join(", ") + " are missing from the archived scan.")]
      : exam.restoredPage
        ? [make("p", "exam-source-note", "Page " + exam.restoredPage + " was reconstructed from the archived solution copy.")]
        : [];
    root.replaceChildren(header, ...notice, choices, ...resume);
  }

  function archiveDisclaimer(subject) {
    const note = make("p", "exam-archive-disclaimer");
    note.append(
      "Note: All exam PDFs, questions, figures, and official answer keys are not my own work and belong to Purdue University and the Purdue faculty who wrote the exams. They are mirrored here from "
    );
    if (subject?.sourceUrl) {
      const label = subject.sourceName === "Boilerexams"
        ? "Boilerexams (Purdue CS 15900) ↗"
        : "Purdue’s public course exam archive ↗";
      const src = link(label, subject.sourceUrl);
      src.target = "_blank";
      src.rel = "noopener";
      note.append(src);
    } else {
      note.append("Purdue’s public course exam archives");
    }
    note.append(
      subject?.sourceName === "Boilerexams"
        ? " for personal study and review (not affiliated with or endorsed by Boilerexams)."
        : " for personal study and review."
    );
    return note;
  }

  function showSubjects(subjects) {
    const header = archiveHeader("Past Exams", "Purdue University");
    const overview = make("div", "exam-archive-overview");
    overview.append(
      make("p", "", "Choose a subject to take a past exam or practice by topic. Take a full exam with a timer or at your own pace. You can scroll through the original PDF or go one question at a time when that view is available."),
      make("p", "", "With a tablet and stylus, you can take the exam like you would on paper. In PDF view, write directly on the exam, circle answers, and add scrap pages for your work."),
      make("p", "", "Use Export my work anytime on exams with an original PDF. After submitting, you can see your score when an answer key is available.")
    );
    const groups = new Map([
      ["MA", { title: "Math", courses: [] }],
      ["STAT", { title: "Statistics", courses: [] }],
      ["CS", { title: "Computer Science", courses: [] }],
      ["other", { title: "Other courses", courses: [] }]
    ]);
    for (const subject of subjects) {
      const department = subject.course.match(/^[A-Z]+/)?.[0];
      (groups.get(department) ?? groups.get("other")).courses.push(subject);
    }
    const directory = make("div", "exam-subjects");
    for (const [department, { title, courses }] of groups) {
      if (!courses.length) continue;
      const section = make("section", "exam-subject-group");
      const heading = make("h2", "", title);
      heading.id = "exam-subject-" + department.toLowerCase();
      section.setAttribute("aria-labelledby", heading.id);
      const list = make("ul", "exam-catalog");
      for (const subject of courses) {
        const row = make("li");
        const label = link(subjectName(subject), subjectUrl(subject), "exam-catalog-title");
        label.append(make("small", "", courseNumber(subject) + " · " + subject.examCount + " exams"));
        row.append(label);
        list.append(row);
      }
      section.append(heading, list);
      directory.append(section);
    }
    root.replaceChildren(header, overview, directory, archiveDisclaimer());
  }

  function catalog(subject, exams) {
    const header = archiveHeader(subjectName(subject), courseNumber(subject), { label: "← Past Exams", href: archive });
    const filter = make("label", "exam-theme", "Exam");
    const select = make("select");
    const filterKey = subject.slug + ".filter";
    const types = [...new Set(exams.map(exam => exam.type))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    for (const type of ["All exams", ...types]) select.add(new Option(type, type));
    select.value = read(filterKey, subject.course === "MA26600" ? read("filter", "All exams") : "All exams");
    if (!select.value) select.value = "All exams";
    filter.append(select);
    const results = make("div", "exam-catalog-results");
    function examList(type) {
      const list = make("ul", "exam-catalog exam-catalog-exams");
      list.append(...exams.filter(exam => exam.type === type).map(exam => {
        const item = make("li");
        const main = link(exam.label, examUrl(subject, exam) + "/start", "exam-catalog-title");
        const attempts = [exam.id, exam.id + ".timed", exam.id + ".untimed", exam.id + ".instant"].map(key => read(key, {}));
        const numbers = exam.questions.length ? exam.questions.filter(q => !q.openResponse).map(q => q.n) : exam.answerSheet ?? [];
        const written = exam.questions.filter(q => q.openResponse).length;
        const count = Math.max(...attempts.map(progress =>
          numbers.filter(n => String(progress[n]?.answer || "").trim()).length));
        let description = numbers.length ? numbers.length + " questions" : "PDF · " + exam.pages.length + " pages";
        if (!exam.questions.length && !exam.answerSheet?.length) description += " · Manual answer sheet";
        if (written) description = numbers.length + " multiple choice";
        if (count) description = count + " of " + numbers.length + " answered";
        if (written) description += " · " + written + " open response";
        main.append(make("small", "", description));
        item.append(main);
        return item;
      }));
      return list;
    }
    function render() {
      save(filterKey, select.value);
      if (select.value !== "All exams") {
        results.replaceChildren(examList(select.value));
        return;
      }
      results.replaceChildren(...types.map(type => {
        const section = make("section", "exam-catalog-group");
        section.append(make("h3", "", type === "Final" ? "Finals" : type), examList(type));
        return section;
      }));
    }
    select.addEventListener("change", render);
    render();
    const modes = make("nav", "exam-course-modes");
    modes.setAttribute("aria-label", "Ways to practice");
    const papers = make("section", "exam-course-papers");
    const papersHeading = make("h2", "", "Past Exams");
    papersHeading.tabIndex = -1;
    const pastExams = button("Past Exams", () => {
      papersHeading.focus({ preventScroll: true });
      papers.scrollIntoView({ block: "start", behavior: "instant" });
    }, "exam-course-mode is-current");
    pastExams.append(make("small", "", "Take a full exam from the archive."));
    modes.append(pastExams);
    if (hasTopics(subject)) {
      const topics = link("Study by Topic", studyUrl(subject), "exam-course-mode");
      topics.append(make("small", "", "Pick a unit or practice one topic at a time."));
      modes.append(topics);
    }
    const random = link("Random Question Bank", randomUrl(subject), "exam-course-mode");
    random.append(make("small", "", "Mix questions from different exams."));
    modes.append(random);
    const controls = make("div", "exam-catalog-controls");
    controls.append(papersHeading, filter);
    papers.append(controls, results);
    const resources = subject.resources?.length ? renderCourseResources(subject.resources) : null;
    root.replaceChildren(header, modes, ...(resources ? [resources] : []), papers, archiveDisclaimer(subject));
  }

  function renderCourseResources(items) {
    const panel = make("details", "exam-course-resources");
    panel.open = true;
    panel.append(make("summary", "", "Study guides & review materials"));
    const list = make("ul", "exam-resource-list");
    for (const item of items) {
      const li = make("li");
      const a = link(item.title + " ↗", item.url, "exam-original");
      a.target = "_blank";
      a.rel = "noopener";
      li.append(a);
      if (item.note) li.append(make("span", "exam-resource-note", " · " + item.note));
      list.append(li);
    }
    panel.append(list);
    return panel;
  }

  function showStudyCatalog(subject, units, unit) {
    const url = studyUrl(subject);
    const rows = unit ? unit.topics.filter(topic => topic.questions.length) : units;
    const header = archiveHeader(unit ? "Unit " + unit.n + " · " + unit.title : "Study by Topic",
      subjectName(subject) + " · " + courseNumber(subject),
      unit ? { label: "← Study by Topic", href: url } : { label: "← " + subjectName(subject), href: subjectUrl(subject) });
    const list = make("ul", "exam-catalog");
    for (const row of rows) {
      const item = make("li");
      const title = unit ? row.title : "Unit " + row.n + " · " + row.title;
      const count = unit ? row.questions.length : row.topics.reduce((sum, topic) => sum + topic.questions.length, 0);
      const href = unit ? url + "/" + unit.n + "/" + row.id : url + "/" + row.n;
      const label = link(title, href, "exam-catalog-title");
      label.append(make("small", "", count + (count === 1 ? " question" : " questions")));
      item.append(label);
      list.append(item);
    }
    const all = unit && link("Practice all questions in this unit", url + "/" + unit.n + "/all", "exam-button");
    root.replaceChildren(header, ...(all ? [all] : []), list);
  }

  function practiceExam(subject, exams, unit, topic) {
    const references = topic ? topic.questions : unit.topics.flatMap(item => item.questions);
    const ordered = new Map(exams.map((exam, position) => [exam.id, position]));
    const sorted = [...references].sort((a, b) => ordered.get(a[0]) - ordered.get(b[0]) || a[1] - b[1]);
    return buildPractice(exams, sorted, {
      id: "study-" + subject.slug + "-" + unit.n + "-" + (topic?.id ?? "all"),
      label: topic?.title ?? unit.title,
      back: { label: "← Unit " + unit.n + " topics", href: studyUrl(subject) + "/" + unit.n }
    });
  }

  function buildPractice(exams, references, details) {
    const sources = new Map(exams.map(exam => [exam.id, exam]));
    const questions = [];
    const answerKey = {};
    for (const [examId, number] of references) {
      const source = sources.get(examId);
      const question = source?.questions.find(item => item.n === number);
      if (!question) throw new Error("A study question is missing from its source exam.");
      const n = questions.length + 1;
      questions.push({ ...question, n, label: details.random ? undefined : question.label, sourceKey: examId + "-" + number,
        answerKeyProvenance: source.answerKey?.[number] ? source.answerKeyProvenance : undefined,
        sourceExam: source.label, sourceQuestion: questionLabel(question), sourcePdf: source.pdf, sourceUrl: question.sourceUrl ?? examSourceUrl(source) });
      if (source.answerKey?.[number]) answerKey[n] = source.answerKey[number];
    }
    return { ...details, questions, answerKey };
  }

  function shuffleQuestions(items) {
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [items[i], items[j]] = [items[j], items[i]];
    }
    return items;
  }

  function weightedQuestions(groups, count) {
    const queues = groups.map(({ items, weight }) => ({
      items: shuffleQuestions([...items]), weight, drawn: 0
    }));
    const selected = new Set();
    while (selected.size < count) {
      let next;
      for (const queue of queues) {
        while (queue.items.length && selected.has(queue.items.at(-1))) queue.items.pop();
        if (!queue.items.length) continue;
        // Reduce a topic's priority as it fills its share of the set.
        if (!next || queue.weight / (queue.drawn + .5) > next.weight / (next.drawn + .5)) next = queue;
      }
      if (!next) break;
      selected.add(next.items.pop());
      next.drawn++;
    }
    return shuffleQuestions([...selected]);
  }

  function splitPercent(total, weights) {
    if (!weights.length) return [];
    const sum = weights.reduce((a, b) => a + b, 0);
    const shares = weights.map(weight => sum ? total * weight / sum : total / weights.length);
    const rounded = shares.map(Math.floor);
    const remaining = total - rounded.reduce((a, b) => a + b, 0);
    const order = shares.map((share, i) => ({ i, fraction: share - rounded[i] }))
      .sort((a, b) => b.fraction - a.fraction);
    for (const { i } of order.slice(0, remaining)) rounded[i]++;
    return rounded;
  }

  function fitFixedShares(fixed, budget) {
    const entries = Object.entries(fixed);
    const weights = entries.map(([, weight]) => weight);
    if (weights.reduce((sum, weight) => sum + weight, 0) <= budget) return { ...fixed };
    const shares = splitPercent(budget, weights);
    return Object.fromEntries(entries.map(([id], i) => [id, shares[i]]));
  }

  function randomBank(subject, exams, units, invalidSet = false) {
    const header = archiveHeader("Random Question Bank", subjectName(subject),
      { label: "← " + subjectName(subject), href: subjectUrl(subject) });
    const pool = new Map();
    for (const exam of exams) {
      for (const question of exam.questions) {
        if (!question.prompt?.length) continue;
        const graded = !question.openResponse && Boolean(exam.answerKey?.[question.n]);
        pool.set(exam.id + ":" + question.n, graded);
      }
    }
    const settingsKey = subject.slug + ".randomSettings";
    const settings = read(settingsKey, {});
    const sizeLabel = make("label", "exam-theme", "Questions");
    const size = make("select");
    for (const count of [5, 10, 20]) size.add(new Option(count, count));
    size.value = String(settings.count ?? 10);
    if (!size.value) size.value = "10";
    sizeLabel.append(size);
    const keyLabel = make("label", "exam-bank-filter");
    const keyed = make("input");
    keyed.type = "checkbox";
    keyed.checked = settings.keyed ?? false;
    keyLabel.append(keyed, "Only questions with an answer key");
    const available = make("p", "exam-bank-count");
    available.setAttribute("role", "status");
    const chooseLabel = make("label", "exam-bank-filter");
    const customize = make("input");
    customize.type = "checkbox";
    customize.checked = Boolean(settings.customize);
    customize.setAttribute("aria-controls", "exam-bank-topics");
    chooseLabel.append(customize, "Choose topics and weights");
    if (!units.length) customize.checked = false;
    const panel = make("div", "exam-bank-topics");
    panel.id = "exam-bank-topics";
    const topics = [];
    const unitOptions = [];
    const mode = make("div", "exam-catalog-controls");
    mode.setAttribute("role", "group");
    mode.setAttribute("aria-label", "Weighting mode");
    let weightMode = settings.weightMode ??
      (settings.customize && Object.keys(settings.weights ?? {}).length ? "detailed" : "simple");
    const modeButton = (label, value) => button(label, () => {
      weightMode = value;
      update();
    }, "exam-button");
    const simple = modeButton("Simple · Units", "simple");
    const detailed = modeButton("Detailed · Topics", "detailed");
    mode.append(simple, detailed);
    const simplePanel = make("div", "exam-bank-simple");
    simplePanel.append(make("p", "", "Auto units give up their share first. Dragging farther reduces the other fixed shares proportionally. Tap Fixed to return a unit to Auto."));
    const sliders = make("div", "exam-bank-sliders");
    simplePanel.append(sliders);
    const detailedPanel = make("div", "exam-bank-detailed");
    const groups = make("div", "exam-bank-units");
    detailedPanel.append(make("p", "", "A weight of 2 gives a topic about twice the share of a topic weighted 1."), groups);
    panel.append(mode, simplePanel, detailedPanel);
    for (const unit of units) {
      const field = make("fieldset", "exam-bank-unit");
      const heading = "Unit " + unit.n + " · " + unit.title;
      field.append(make("legend", "", heading));
      const unitItems = new Set();
      for (const topic of unit.topics) {
        const items = [...new Set(topic.questions.map(([id, number]) => id + ":" + number))].filter(id => pool.has(id));
        if (!items.length) continue;
        for (const item of items) unitItems.add(item);
        const id = unit.n + ":" + topic.id;
        const row = make("div", "exam-bank-topic");
        const label = make("label", "exam-bank-filter");
        const include = make("input");
        include.type = "checkbox";
        const savedWeight = settings.weights?.[id];
        include.checked = Boolean(savedWeight);
        label.append(include, topic.title);
        const weight = make("input");
        weight.type = "number";
        weight.min = "1";
        weight.max = "100";
        weight.value = String(savedWeight || 1);
        weight.setAttribute("aria-label", "Weight for " + topic.title);
        const count = make("small", "exam-bank-topic-count");
        row.append(label, weight, count);
        field.append(row);
        topics.push({ id, items, include, weight, count });
      }
      if (!unitItems.size) continue;
      groups.append(field);
      const row = make("div", "exam-bank-slider");
      const label = make("label", "", heading);
      const slider = make("input");
      slider.id = "exam-bank-unit-" + unit.n;
      slider.type = "range";
      slider.min = "0";
      slider.max = "100";
      label.htmlFor = slider.id;
      const percentage = make("span", "exam-bank-percentage");
      const lock = button("Auto", () => {
        if (Object.hasOwn(fixedShares, unit.n)) delete fixedShares[unit.n];
        else setFixedShare(unit.n, slider.valueAsNumber);
        update();
      }, "exam-button exam-bank-lock");
      lock.setAttribute("aria-label", "Lock share for " + heading);
      row.append(label, percentage, slider, lock);
      sliders.append(row);
      unitOptions.push({ id: unit.n, items: [...unitItems], slider, percentage, lock });
    }
    const isEligible = id => !keyed.checked || pool.get(id);
    const weightValue = input => Math.max(1, Math.min(100, Math.round(input.valueAsNumber || 1)));
    const unitWeights = { ...settings.unitWeights };
    let fixedShares = fitFixedShares(settings.fixedShares ?? {}, 100);
    const setFixedShare = (id, share, baseline = fixedShares) => {
      const others = { ...baseline };
      delete others[id];
      fixedShares = { ...fitFixedShares(others, 100 - share), [id]: share };
    };
    const isFixed = unit => Object.hasOwn(fixedShares, unit.id);
    const eligibleUnits = () => unitOptions.filter(unit => unit.items.some(isEligible));
    const sharesFor = availableUnits => {
      const automatic = availableUnits.filter(unit => !isFixed(unit));
      const fixedTotal = availableUnits.reduce((total, unit) => total + (fixedShares[unit.id] ?? 0), 0);
      const shares = splitPercent(Math.max(0, 100 - fixedTotal), automatic.map(unit => unitWeights[unit.id] ?? 0));
      return availableUnits.map(unit => fixedShares[unit.id] ?? shares.shift());
    };
    for (const unit of unitOptions) {
      let baseline;
      unit.slider.addEventListener("pointerdown", () => { baseline = { ...fixedShares }; });
      unit.slider.addEventListener("input", () => {
        setFixedShare(unit.id, unit.slider.valueAsNumber, baseline);
        update();
      });
      for (const type of ["change", "pointerup", "pointercancel", "blur"]) {
        unit.slider.addEventListener(type, () => { baseline = undefined; });
      }
    }
    const candidates = () => {
      if (!customize.checked) return [{ items: [...pool.keys()].filter(isEligible), weight: 1 }];
      if (weightMode === "detailed") return topics.filter(topic => topic.include.checked)
        .map(topic => ({ items: topic.items.filter(isEligible), weight: weightValue(topic.weight) }));
      const eligible = eligibleUnits();
      const shares = sharesFor(eligible);
      return eligible.flatMap((unit, i) => shares[i]
        ? [{ items: unit.items.filter(isEligible), weight: shares[i] }] : []);
    };
    const start = button("Start random set", () => {
      update();
      if (start.disabled) return;
      const items = weightedQuestions(candidates(), Number(size.value));
      if (items.length) location.hash = randomUrl(subject) + "/" + items.join(",");
    }, "exam-button exam-study-link");
    const update = () => {
      panel.hidden = !customize.checked;
      simplePanel.hidden = weightMode !== "simple";
      detailedPanel.hidden = weightMode !== "detailed";
      pressed(simple, weightMode === "simple");
      pressed(detailed, weightMode === "detailed");
      const eligible = eligibleUnits();
      const shares = sharesFor(eligible);
      for (const unit of unitOptions) {
        const i = eligible.indexOf(unit);
        const share = shares[i] ?? 0;
        unit.slider.disabled = i < 0;
        unit.slider.value = String(share);
        unit.percentage.textContent = share + "%";
        unit.slider.setAttribute("aria-valuetext", unit.percentage.textContent);
        pressed(unit.lock, isFixed(unit));
        unit.lock.textContent = isFixed(unit) ? "Fixed" : "Auto";
        unit.lock.title = isFixed(unit) ? "Return to Auto" : "Keep this share fixed";
        unit.lock.disabled = i < 0 && !isFixed(unit);
      }
      for (const topic of topics) {
        const count = topic.items.filter(isEligible).length;
        topic.count.textContent = count + " available";
        topic.include.disabled = !count;
        topic.weight.disabled = !count || !topic.include.checked;
      }
      const count = new Set(candidates().flatMap(group => group.items)).size;
      const unassigned = customize.checked && weightMode === "simple" && eligible.length
        ? 100 - shares.reduce((sum, share) => sum + share, 0) : 0;
      start.disabled = !count || unassigned !== 0;
      const selectedSize = Number(size.value);
      available.textContent = unassigned > 0
        ? unassigned + "% unassigned. Increase a share or return a unit to Auto."
        : !count && customize.checked
        ? (weightMode === "detailed" ? "Choose at least one topic with available questions." : "No questions are available for these units.")
        : count + (count === 1 ? " question available" : " questions available") +
          (count && count < selectedSize ? " · This set will use all " + count + "." : "");
      save(settingsKey, {
        count: selectedSize, keyed: keyed.checked, customize: customize.checked, weightMode, unitWeights, fixedShares,
        weights: Object.fromEntries(topics.filter(topic => topic.include.checked).map(topic => [topic.id, weightValue(topic.weight)]))
      });
    };
    for (const control of [size, keyed, customize, panel]) control.addEventListener("change", update);
    update();
    const controls = make("div", "exam-catalog-controls");
    controls.append(sizeLabel, keyLabel);
    if (units.length) controls.append(chooseLabel);
    root.replaceChildren(header,
      ...(invalidSet ? [make("p", "", "Some questions in that set are no longer available. Start a new set below.")] : []),
      controls, panel, available, start);
  }

  function randomPractice(subject, exams, selection) {
    const items = selection.split(",");
    if (items.length > 20 || new Set(items).size !== items.length) return null;
    const sources = new Map(exams.map(exam => [exam.id, exam]));
    const references = items.map(item => {
      const [id, number, extra] = item.split(":");
      return extra === undefined && sources.get(id)?.questions.find(q => String(q.n) === number && q.prompt?.length)
        ? [id, Number(number)] : null;
    });
    if (references.some(item => !item)) return null;
    return buildPractice(exams, references, {
      id: "random-" + subject.slug + "-" + selection,
      label: "Random Question Bank",
      back: { label: "← New random set", href: randomUrl(subject) },
      random: true
    });
  }

  class ExamSession {
    constructor(subject, exam, mode, attemptMode = "") {
      this.subject = subject;
      this.attemptMode = attemptMode;
      this.instantFeedback = attemptMode === "instant";
      this.attemptKey = attemptMode ? exam.id + "." + attemptMode : exam.id;
      this.hasPdf = Boolean(exam.pdf);
      this.hasQuestionView = Boolean(exam.questions.length);
      if (!this.hasPdf && this.hasQuestionView) mode = "question";
      const letters = "ABCDEFGHIJ";
      this.manualAnswerSheet = mode === "pdf" && !this.hasQuestionView && !exam.answerSheet?.length;
      this.answerSheet = mode === "pdf" && Boolean(this.manualAnswerSheet || exam.answerSheet?.length);
      const lastAnswer = Math.max(4, ...Object.values(exam.answerKey ?? {}).flat().map(label => letters.indexOf(label)));
      const sheetChoices = [...letters.slice(0, lastAnswer + 1)];
      this.manualSheetKey = this.attemptKey + ".manualQuestions";
      this.exam = this.manualAnswerSheet ? {
        ...exam,
        questions: Array.from({ length: Math.max(1, read(this.manualSheetKey, 1)) }, (_, i) => this.manualQuestion(i + 1))
      } : this.answerSheet && !this.hasQuestionView ? {
        ...exam,
        questions: exam.answerSheet.map(n => ({
          n, choices: exam.answerKey[n] ? sheetChoices.map(label => ({ label })) : []
        }))
      } : exam;
      this.mode = mode;
      this.isStudy = Boolean(exam.back);
      this.progress = read(this.attemptKey, {});
      this.originalPdfDrawingsKey = this.attemptKey + ".drawings";
      this.pdfDrawingsKey = exam.restoredPage ? this.attemptKey + ".restoredDrawings" : this.originalPdfDrawingsKey;
      this.questionDrawingsKey = this.attemptKey + ".questionDrawings";
      this.drawingsKey = mode === "pdf" ? this.pdfDrawingsKey : this.questionDrawingsKey;
      this.drawings = mode === "pdf" ? this.readPdfDrawings() : read(this.drawingsKey, {});
      const originalScrapKey = this.attemptKey + ".scrapPages";
      this.scrapPagesKey = exam.restoredPage ? this.attemptKey + ".restoredScrapPages" : originalScrapKey;
      let scraps = read(this.scrapPagesKey, null);
      if (scraps === null) {
        scraps = read(originalScrapKey, 0);
        if (exam.restoredPage && Array.isArray(scraps)) {
          scraps = scraps.map(page => this.restoredPageNumber(page));
        }
      }
      const lastPage = exam.pages?.length ?? 0;
      this.scrapPages = Array.isArray(scraps)
        ? scraps.map(page => Number.isInteger(page) && page >= 1 && page <= lastPage ? page : lastPage)
        : Number.isSafeInteger(scraps) && scraps > 0 ? Array(scraps).fill(lastPage) : [];
      this.drawingHistory = [];
      this.drawingRedo = [];
      this.questionDrawingHistory = new Map();
      this.feedbackStrokeBounds = new WeakMap();
      this.questionKeys = Object.fromEntries(this.exam.questions.map(q => [q.n, q.sourceKey ?? q.n]));
      this.openResponses = new Set(this.exam.questions.filter(q => q.openResponse).map(q => q.n));
      this.answerKey = exam.answerKey ?? {};
      const submission = read(this.attemptKey + ".submission", null);
      this.submitted = this.restoreSubmission(submission);
      const position = read(this.attemptKey + ".position", 1);
      this.index = Math.max(0, this.exam.questions.findIndex(q => this.questionKeys[q.n] === position));
      this.shortcuts = read("shortcuts", true);
      this.largeButtons = read("largeButtons", false);
      this.penOnlyPreference = read("penOnly", null);
      this.penOnly = this.penOnlyPreference ?? usesTabletInput();
      this.tool = this.penOnly ? "draw" : "answer";
      const penSize = read("penSize", "Medium");
      this.penSize = Object.hasOwn(penSizes, penSize) ? penSize : "Medium";
      const penColor = read("penColor", "default");
      this.penColor = Object.hasOwn(penColors, penColor) || penColor === "graphite" || hexPenColor.test(penColor)
        ? penColor : "default";
      this.scribbleErase = read("scribbleErase", true);
      const smoothing = read("motionSmoothing", 0);
      this.motionSmoothing = smoothing === true ? 35 : Number.isFinite(smoothing)
        ? Math.max(0, Math.min(100, Math.round(smoothing))) : 0;
      const legacySmoothing = read("legacyMotionSmoothing", null);
      this.legacyMotionSmoothing = legacySmoothing ?? this.motionSmoothing;
      if (legacySmoothing === null) save("legacyMotionSmoothing", this.legacyMotionSmoothing);
      this.zoomKey = exam.id + (mode === "pdf" ? ".zoom" : ".questionZoom");
      this.zoom = read(this.zoomKey, 100);
      if (!zoomLevels.includes(this.zoom)) this.zoom = 100;
      this.pages = new Map();
      this.pageTasks = new Map();
      this.life = new AbortController();
      this.questionVersion = 0;
      this.documentVersion = 0;
    }

    close() {
      this.life.abort();
      this.clearExportStatus();
      clearInterval(this.timerInterval);
      this.observer?.disconnect();
      this.controlsObserver?.disconnect();
      this.pdfResizeObserver?.disconnect();
      this.promptObserver?.disconnect();
      this.loading?.destroy().catch(() => {});
    }

    get question() { return this.exam.questions[this.index]; }

    manualQuestion(number) {
      return { n: number, choices: [..."ABCDEFGHIJ"].map(label => ({ label })) };
    }

    addManualQuestion() {
      if (this.finishTimedExam() || this.submitted) return;
      const index = this.exam.questions.length;
      const number = index + 1;
      this.exam.questions.push(this.manualQuestion(number));
      this.questionKeys[number] = number;
      const jump = button(number, () => this.goTo(index), "exam-jump");
      this.jumpButtons.set(number, jump);
      this.questionNav.append(jump);
      this.saveAttempt(this.manualSheetKey, number);
      this.setIndex(index, { focus: true });
    }

    progressFor(number) { return this.progress[this.questionKeys[number]] ?? {}; }

    record(question = this.question) { return this.progress[this.questionKeys[question.n]] ??= {}; }

    restoredPageNumber(originalPage) {
      return originalPage >= this.exam.restoredPage ? Number(originalPage) + 1 : originalPage;
    }

    readPdfDrawings() {
      const drawings = read(this.pdfDrawingsKey, null);
      if (drawings || !this.exam.restoredPage) return drawings ?? {};
      return Object.fromEntries(Object.entries(read(this.originalPdfDrawingsKey, {}))
        .map(([page, strokes]) => [this.restoredPageNumber(page), strokes]));
    }

    saveAttempt(key, value) {
      if (save(key, value)) pendingAttemptWrites.delete(key);
      else pendingAttemptWrites.set(key, value);
      this.updateStorageNotice();
    }

    updateStorageNotice() {
      const unsaved = [this.attemptKey, this.attemptKey + ".submission", this.attemptKey + ".timer",
        this.pdfDrawingsKey, this.questionDrawingsKey, this.scrapPagesKey, this.manualSheetKey]
        .some(key => pendingAttemptWrites.has(key));
      const message = unsaved
        ? "Some exam changes could not be saved to this browser. Keep this tab open to retain your work."
        : "";
      if (this.storageNotice.textContent !== message) this.storageNotice.textContent = message;
    }

    update(question, edit) {
      this.progress = read(this.attemptKey, this.progress);
      if (this.submitted) this.restoreSubmission(read(this.attemptKey + ".submission", null));
      const record = this.record(question);
      edit(record);
      this.saveAttempt(this.attemptKey, this.progress);
      this.refresh();
    }

    answerRevealed(question) {
      return this.instantFeedback && !this.openResponses.has(question) && Boolean(this.progressFor(question).answer);
    }

    grade(question) {
      const expected = this.answerKey[question];
      if ((!this.submitted && !this.answerRevealed(question)) || !expected || this.openResponses.has(question)) return "";
      const answer = this.progressFor(question).answer;
      if (!answer) return "Unanswered";
      return this.isCorrectChoice(question, answer) ? "Correct" : "Incorrect";
    }

    isCorrectChoice(number, label) {
      const expected = this.answerKey[number];
      return Array.isArray(expected) ? expected.includes(label) : expected === label;
    }

    answerSignature(questions = this.exam.questions) {
      return JSON.stringify(questions.map(question => {
        const answer = this.progressFor(question.n).answer ?? "";
        return question.sourceKey ? [question.sourceKey, answer] : answer;
      }));
    }

    restoreSubmission(submission) {
      if (submission?.answers) {
        for (const key of Object.values(this.questionKeys)) {
          const record = this.progress[key] ??= {};
          delete record.answer;
          if (Object.hasOwn(submission.answers, key)) record.answer = submission.answers[key];
        }
        return true;
      }
      if (typeof submission !== "string") return false;
      if (!this.isStudy) return true;
      return submission === this.answerSignature() ||
        submission === this.answerSignature(this.exam.questions.filter(q => !q.studyTopic));
    }

    syncSubmission() {
      if (this.submitted) return false;
      const submission = read(this.attemptKey + ".submission", null);
      if (!submission) return false;
      this.progress = read(this.attemptKey, this.progress);
      if (!this.restoreSubmission(submission)) return false;
      this.submitted = true;
      if (this.timerKey) this.timer = read(this.timerKey, this.timer);
      this.tool = "answer";
      if (this.mode === "question") this.renderQuestion();
      this.updateTimer();
      this.renderResult();
      this.refresh();
      return true;
    }

    submitIfComplete() {
      if (!this.instantFeedback || this.submitted) return false;
      const questions = this.exam.questions.filter(question => !question.openResponse);
      if (!questions.length || !questions.every(question => this.progressFor(question.n).answer?.trim())) return false;
      this.submit({ automatic: true });
      return true;
    }

    finishTimedExam() {
      if (this.submitButton?.isConnected && this.syncSubmission()) return true;
      const timer = this.timer;
      if (this.attemptMode !== "timed" || this.submitted || !timer || timer.pausedAt != null ||
          timer.deadline > Date.now() || !this.submitButton?.isConnected) return false;
      this.submit({ automatic: true, expired: true });
      return true;
    }

    submit({ automatic = false, expired = false } = {}) {
      if (this.syncSubmission() || this.submitted) return;
      this.submitted = true;
      this.tool = "answer";
      this.progress = read(this.attemptKey, this.progress);
      const answers = Object.fromEntries(Object.entries(this.progress)
        .filter(([, record]) => record.answer !== undefined)
        .map(([key, record]) => [key, record.answer]));
      this.saveAttempt(this.attemptKey + ".submission", { answers });
      if (this.timer?.deadline && !this.timer.stoppedAt) {
        this.timer.stoppedAt = expired ? this.timer.deadline : (this.timer.pausedAt ?? Date.now());
        delete this.timer.pausedAt;
        this.saveAttempt(this.timerKey, this.timer);
      }
      this.updateTimer();
      this.renderResult();
      this.refresh();
      this.sidebar.scrollTop = 0;
      if (expired) this.live.textContent = "Time’s up. Your exam was submitted.";
      if (!automatic) this.result.focus({ preventScroll: true });
    }

    reset() {
      const resetMessage = this.isStudy
        ? "Reset this attempt? Your answers, bookmarks, drawings, and score will be cleared."
        : "Reset this attempt? Your answers, bookmarks, drawings, scrap pages, and score will be cleared." +
          (this.timerKey ? " Your timer will reset too." : "");
      if (!window.confirm(resetMessage)) return;
      for (const { dismiss } of this.pdfReviewCards?.values() ?? []) dismiss();
      this.progress = {};
      this.submitted = false;
      this.tool = "answer";
      this.saveAttempt(this.attemptKey, this.progress);
      this.setLassoSelection(null);
      this.drawings = {};
      this.drawingHistory.length = 0;
      this.drawingRedo.length = 0;
      this.questionDrawingHistory.clear();
      this.updateDrawingHistoryControls();
      this.saveAttempt(this.questionDrawingsKey, null);
      if (!this.isStudy) {
        this.saveAttempt(this.pdfDrawingsKey, {});
        this.scrapPages = [];
        this.saveAttempt(this.scrapPagesKey, 0);
        for (const [number, page] of this.pages) {
          if (page.scrap) {
            page.wrapper.remove();
            this.pages.delete(number);
            continue;
          }
          for (const { svg } of page.drawingSurfaces) svg.replaceChildren();
        }
      }
      if (this.timerKey) {
        if (this.attemptMode === "timed") this.beginTimer();
        else {
          this.timer = null;
          this.saveAttempt(this.timerKey, null);
        }
      }
      if (this.mode === "pdf") {
        for (const pageNumber of this.pages.keys()) this.refreshInk(pageNumber);
      }
      if (this.instantFeedback && this.mode === "pdf" && this.explanations) this.updatePdfNotes();
      this.questionHeading = null;
      this.dockQuestion = null;
      this.hintQuestion = null;
      for (const detail of this.content.querySelectorAll(".exam-response details")) {
        if (detail.classList.contains("exam-saved-response")) detail.remove();
        else detail.open = false;
      }
      this.saveAttempt(this.attemptKey + ".submission", null);
      this.updateTimer();
      this.renderResult("Attempt reset.");
      this.goTo(0);
    }

    renderResult(unsubmittedMessage = "") {
      this.submitButton.textContent = this.submitted ? "Submitted" : this.isStudy ? "Submit practice" : "Submit exam";
      this.submitButton.disabled = this.submitted;
      if (this.addManualQuestionButton) this.addManualQuestionButton.disabled = this.submitted;
      this.clearExportStatus();
      this.reviewTools.replaceChildren();
      this.explanationToggle = null;
      if (!this.submitted) {
        this.result.textContent = unsubmittedMessage;
        return;
      }
      const archivedAnswers = this.exam.archivedKey ?? this.exam.archivedSolutions;
      if (archivedAnswers) {
        const label = this.exam.archivedKey ? "Open archived answer key ↗" : "Open archived solutions ↗";
        const key = link(label, archivedAnswers, "exam-original");
        key.target = "_blank";
        key.rel = "noopener";
        this.reviewTools.append(key);
      }
      const results = this.exam.questions.map(q => this.grade(q.n)).filter(Boolean);
      if (this.mode === "pdf") {
        this.explanationToggle = button(this.instantFeedback ? "Show feedback" : "Show explanation", () => {
          const current = this.content.querySelector('[data-pdf-solution="' + this.question.n + '"]') ??
            this.content.querySelector("[data-pdf-solution]");
          current?.scrollIntoView({ block: "nearest", inline: "nearest" });
          current?.click();
        }, "exam-text-button");
        this.reviewTools.append(this.explanationToggle);
        this.syncExplanationButton();
      }
      if (!results.length) {
        this.result.textContent = this.openResponses.size
          ? "Submitted. Check your work below each open response."
          : "Attempt submitted. There’s no answer key for automatic grading.";
        if (this.openResponses.size && this.openResponses.size < this.exam.questions.length) {
          this.result.append(make("span", "", "No multiple-choice key available."));
        }
        return;
      }
      const correct = results.filter(result => result === "Correct").length;
      const blank = results.filter(result => result === "Unanswered").length;
      const ungraded = this.exam.questions.length - results.length;
      this.result.replaceChildren(
        make("strong", "", correct + " / " + results.length + " correct"),
        make("span", "", Math.round(correct / results.length * 100) + "% · " + blank + " unanswered")
      );
      if (ungraded) {
        const written = this.openResponses.size;
        const message = written === ungraded
          ? written + " open response" + (written === 1 ? "" : "s") + " for self-check."
          : ungraded + " question" + (ungraded === 1 ? " needs" : "s need") + " manual review.";
        this.result.append(make("span", "", message));
      }
    }

    clearExportStatus() {
      if (this.exportPreviewUrl) {
        URL.revokeObjectURL(this.exportPreviewUrl);
        this.exportPreviewUrl = null;
      }
      if (this.exportStatus) this.exportStatus.textContent = "";
    }

    async exportPdf(control, makeFile) {
      if (this.exporting) return;
      this.exporting = true;
      const label = control.textContent;
      control.disabled = true;
      control.textContent = "Exporting…";
      this.clearExportStatus();
      try {
        const file = await makeFile();
        if (file && !this.life.signal.aborted) await this.deliverPdf(file);
      } catch (error) {
        if (this.life.signal.aborted) return;
        console.error(error);
        this.exportStatus.textContent = "Could not export the PDF. Try again.";
      } finally {
        this.exporting = false;
        control.disabled = false;
        control.textContent = label;
      }
    }

    async deliverPdf(file) {
      if (isIPad()) {
        const data = { files: [file] };
        if (hasPdfShare() && navigator.canShare(data)) {
          const share = async () => {
            try {
              await navigator.share(data);
              return true;
            } catch (error) {
              return error.name === "AbortError";
            }
          };
          if (navigator.userActivation?.isActive !== false && await share()) return;
          if (this.life.signal.aborted) return;
          const retry = button("Share PDF", async () => {
            retry.disabled = true;
            if (await share()) retry.remove();
            else if (retry.isConnected) this.showPdfPreview(file);
          }, "exam-button");
          this.exportStatus.replaceChildren(retry);
          return;
        }
        this.showPdfPreview(file);
        return;
      }
      const url = URL.createObjectURL(file);
      const download = link("", url);
      download.download = file.name;
      download.hidden = true;
      root.append(download);
      download.click();
      download.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    }

    showPdfPreview(file) {
      this.clearExportStatus();
      const url = URL.createObjectURL(file);
      this.exportPreviewUrl = url;
      const preview = link("Open PDF to share", url, "exam-button");
      preview.target = "_blank";
      preview.rel = "noopener";
      preview.addEventListener("click", () => {
        if (this.exportPreviewUrl === url) this.exportPreviewUrl = null;
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
      }, { once: true });
      this.exportStatus.append(preview);
    }

    async workPdf() {
      const submitted = this.submitted;
      const answers = this.exam.questions.flatMap(({ n, page, region, choices }) => {
        const answer = this.progressFor(n).answer;
        if (!answer) return [];
        const choice = choices.find(item => item.label === answer);
        return [{ number: n, answer, ...(choice && page && { page, region, marker: choice.marker }) }];
      });
      const drawings = { ...(this.mode === "pdf" ? this.drawings : this.readPdfDrawings()) };
      for (const { n, page } of this.exam.questions) {
        const ink = this.progressFor(n).ink;
        if (page && ink?.length) drawings[page] = [...(drawings[page] ?? []), ...ink];
      }
      const prepareStrokes = strokes => strokes.map(stroke => {
        const points = this.displayedInkPoints(stroke);
        if (points === (stroke.points ?? stroke)) return stroke;
        return Array.isArray(stroke) ? { points } : { ...stroke, points };
      });
      for (const [page, strokes] of Object.entries(drawings)) {
        drawings[page] = prepareStrokes(strokes);
      }
      const questionDrawings = this.mode === "question" ? this.drawings : read(this.questionDrawingsKey, {});
      const questionWork = this.exam.questions.flatMap(question => {
        const strokes = questionDrawings[this.questionKeys[question.n]];
        if (!strokes?.length) return [];
        const aspect = strokes.findLast(stroke => Number.isFinite(stroke.paperAspect))?.paperAspect;
        return [{ label: questionLabel(question), page: question.page, aspect, strokes: prepareStrokes(strokes) }];
      });
      const { exportExamPdf } = await import(exportModule.href);
      const bytes = await exportExamPdf({
        source: this.exam.pdf,
        signal: this.life.signal,
        title: this.exam.label,
        drawings,
        questionWork,
        scrapPages: [...this.scrapPages],
        scrapSize: this.exam.pages.at(-1) ?? [612, 792],
        answers,
        loadPage: number => this.page(number)
      });
      if (submitted && !this.submitted) return;
      return new File([bytes], this.exam.id + "-my-work.pdf", { type: "application/pdf" });
    }

    sourceKey(question) {
      return question.sourceKey ?? this.exam.id + "-" + question.n;
    }

    mark(question, type) {
      this.update(question, record => { record[type] = !record[type]; });
    }

    choose(question, value) {
      if (this.finishTimedExam() || this.submitted || this.answerRevealed(question.n)) return;
      this.update(question, record => {
        if (typeof value === "string" && value === record.answer) delete record.answer;
        else {
          record.answer = value;
          record.strikes = (record.strikes ?? []).filter(label => label !== value);
        }
      });
      if (this.submitIfComplete()) return;
      const page = this.pages.get(question.page);
      if (page && this.answerRevealed(question.n) && this.explanations) {
        this.updatePdfExplanation(page, question);
        this.syncPageFeedback(page);
      }
    }

    strike(question, label) {
      if (this.finishTimedExam() || this.submitted || this.answerRevealed(question.n)) return;
      this.update(question, record => {
        const strikes = new Set(record.strikes ?? []);
        if (strikes.has(label)) strikes.delete(label);
        else {
          strikes.add(label);
          if (record.answer === label) delete record.answer;
        }
        record.strikes = [...strikes];
      });
    }

    goTo(index) {
      if (this.manualAnswerSheet && !this.submitted && index === this.exam.questions.length) {
        this.addManualQuestion();
        return;
      }
      if (index < 0 || index >= this.exam.questions.length) return;
      if (this.mobile.matches && this.toolsOpen) this.setToolsOpen(false);
      this.setIndex(index, { scroll: true, focus: true });
    }

    setIndex(index, { scroll = false, focus = false } = {}) {
      if (index < 0 || index >= this.exam.questions.length) return;
      const changed = this.index !== index;
      this.index = index;
      if (this.question.openResponse && this.tool === "strike") this.tool = "answer";
      save(this.attemptKey + ".position", this.questionKeys[this.question.n]);
      if (this.mode === "question" && (changed || !this.questionHeading)) this.renderQuestion();
      if (this.mode === "pdf" && scroll) {
        const anchor = this.pages.get(this.question.page)?.anchors.get(this.question.n);
        anchor?.scrollIntoView({ block: "start", inline: "nearest", behavior: "instant" });
        this.scrollAnchorY = window.scrollY;
        if (this.zoom > 100) this.content.scrollLeft = this.content.scrollWidth * .09;
        if (focus && anchor) document.getElementById("exam-work-" + this.question.n).focus({ preventScroll: true });
      }
      if (focus && this.answerSheet) {
        this.live.textContent = "Question " + questionLabel(this.question);
      } else if (focus && this.mode === "question") {
        this.questionHeading?.focus({ preventScroll: true });
        this.questionHeading?.scrollIntoView({ block: "start" });
      }
      this.refresh();
    }

    refresh() {
      const timedInProgress = this.attemptMode === "timed" && !this.submitted;
      this.content.toggleAttribute("data-timed-in-progress", timedInProgress);
      if (this.solutionLink) this.solutionLink.hidden = timedInProgress;
      this.content.dataset.tool = this.tool;
      this.content.toggleAttribute("data-pen-only", this.penOnly);
      if (this.drawButton) {
        if (this.tool !== "lasso") this.setLassoSelection(null);
        pressed(this.drawButton, this.tool === "draw");
        pressed(this.eraseButton, this.tool === "erase");
        pressed(this.lassoButton, this.tool === "lasso");
        pressed(this.palmRejectionButton, this.penOnly);
      }
      if (!this.question) return;
      const record = this.record();
      if (this.mobilePosition) this.mobilePosition.textContent = questionLabel(this.question) + " (" + (this.index + 1) + " / " + this.exam.questions.length + ")";
      if (this.activeNumber) this.activeNumber.textContent = "Question " + questionLabel(this.question);
      for (const [n, element] of this.jumpButtons) {
        const state = this.progressFor(n);
        const current = n === this.question.n;
        const labels = ["Question " + element.textContent];
        if (this.openResponses.has(n)) labels.push("open response");
        if (state.answer) labels.push(this.openResponses.has(n) ? "saved answer" : "answered");
        if (state.ink?.length) labels.push("highlighted");
        if (state.bookmark) labels.push("bookmarked");
        const grade = this.grade(n);
        if (grade) labels.push(grade.toLowerCase());
        element.dataset.grade = grade.toLowerCase();
        element.setAttribute("aria-label", labels.join(", "));
        element.title = labels.join(", ");
        element.classList.toggle("is-answered", Boolean(state.answer) && !this.openResponses.has(n));
        element.classList.toggle("is-highlighted", Boolean(state.ink?.length));
        element.classList.toggle("is-bookmarked", Boolean(state.bookmark));
        if (current) element.setAttribute("aria-current", "step");
        else element.removeAttribute("aria-current");
      }
      for (const [type, element] of Object.entries(this.markButtons)) pressed(element, record[type]);
      if (this.strikeButton) {
        this.strikeButton.hidden = Boolean(this.question.openResponse);
        this.strikeButton.disabled = this.submitted || this.answerRevealed(this.question.n);
        pressed(this.strikeButton, this.tool === "strike");
      }
      if (this.clearInkButton) this.clearInkButton.hidden = !record.ink?.length;
      this.renderHints();
      this.renderDifficulty();
      this.renderExplanation();
      for (const el of this.previousButtons) el.disabled = this.index === 0;
      const canAddQuestion = this.manualAnswerSheet && !this.submitted;
      for (const el of this.nextButtons) el.disabled = !canAddQuestion && this.index === this.exam.questions.length - 1;
      if (this.mode === "question") {
        for (const row of this.choiceControls ?? []) this.choiceState(row, this.question.n);
      } else {
        for (const page of this.pages.values()) {
          for (const [n, area] of page.anchors) {
            area.classList.toggle("is-current", n === this.question.n);
          }
          for (const row of page.hotspots) this.choiceState(row, row.question.n);
          for (const { question, controls } of page.inlineAnswers ?? []) {
            for (const row of controls) this.choiceState(row, question.n);
          }
        }
        if (this.dockQuestion !== this.question) {
          this.dockQuestion = this.question;
          const needsDock = !this.question.openResponse && (this.answerSheet || this.largeButtons ||
            !this.question.choices.length ||
            (!this.question.pdfAnswerRow && this.question.choices.some(choice => !choice.marker)));
          this.dock.hidden = !needsDock;
          if (needsDock) {
            this.dockChoices = this.renderChoices(this.dock, this.question, true);
          } else {
            this.dock.replaceChildren();
            this.dockChoices = [];
            this.writtenInput = null;
          }
        }
        for (const row of this.dockChoices) this.choiceState(row, this.question.n);
      }
      if (this.writtenInput) this.writtenInput.readOnly = this.submitted;
    }

    choiceState({ label, select, strike, wrapper, status }, number) {
      const record = this.progressFor(number);
      const selected = record.answer === label;
      const crossed = Boolean(record.strikes?.includes(label));
      const reviewedWrong = this.grade(number) === "Incorrect";
      const locked = this.submitted || this.answerRevealed(number);
      const correctChoice = locked && this.isCorrectChoice(number, label);
      const showCorrect = correctChoice && !selected && this.grade(number) !== "Correct";
      const showIncorrect = reviewedWrong && selected;
      pressed(select, selected);
      select.disabled = locked;
      if (strike) {
        // A locked answer can still contain an equation wider than the screen.
        if (locked) {
          wrapper.tabIndex = 0;
          wrapper.setAttribute("role", "group");
          wrapper.setAttribute("aria-label", "Choice " + label + (selected ? ", selected" : ""));
          wrapper.setAttribute("aria-describedby", select.getAttribute("aria-describedby"));
        } else {
          for (const attribute of ["tabindex", "role", "aria-label", "aria-describedby"]) wrapper.removeAttribute(attribute);
        }
        strike.disabled = locked;
        pressed(strike, crossed);
      }
      wrapper.classList.toggle("is-selected", selected);
      wrapper.classList.toggle("is-struck", crossed);
      wrapper.classList.toggle("is-correct-answer", showCorrect);
      wrapper.classList.toggle("is-incorrect-answer", showIncorrect);
      const state = [];
      if (crossed) state.push("Crossed out.");
      if (correctChoice) state.push("Correct answer.");
      if (showIncorrect) state.push("Your answer was incorrect.");
      if (status.textContent !== state.join(" ")) status.textContent = state.join(" ");
    }

    makePaging(compact = false) {
      const row = make("div", "exam-paging");
      const prev = button(compact ? "←" : "← Previous", () => this.goTo(this.index - 1), "exam-button");
      const next = button(compact ? "→" : "Next →", () => this.goTo(this.index + 1), "exam-button");
      row.append(prev, next);
      if (compact) {
        prev.setAttribute("aria-label", "Previous question");
        next.setAttribute("aria-label", "Next question");
        this.mobilePosition = make("span", "exam-position");
        prev.after(this.mobilePosition);
      }
      this.previousButtons.push(prev);
      this.nextButtons.push(next);
      return row;
    }

    async loadHints() {
      try {
        const [units, hints] = await Promise.all([
          index(this.subject.studyManifest), index(this.subject.hintsManifest)
        ]);
        if (this.life.signal.aborted) return;
        this.hints = new Map();
        for (const unit of units) {
          for (const topic of unit.topics) {
            for (const [id, number] of topic.questions) {
              const key = id + "-" + number;
              const start = hints.questions[key] ?? hints.topics[topic.id];
              if (start) this.hints.set(key, [topic.title, start]);
            }
          }
        }
        this.renderHints();
      } catch (error) {
        if (!this.life.signal.aborted) console.warn("Could not load exam hints.", error);
      }
    }

    renderHints() {
      if (!this.hints || this.hintQuestion === this.question) return;
      this.hintQuestion = this.question;
      const key = this.sourceKey(this.question);
      const hints = this.hints.get(key);
      this.hintPanel.hidden = !hints;
      this.hintPanel.replaceChildren();
      if (!hints) return;
      for (const [index, label] of ["Hint 1 · Topic", "Hint 2 · How to start"].entries()) {
        const hint = make("details");
        hint.append(make("summary", "", label), make("p", "exam-typeset", hints[index]));
        this.hintPanel.append(hint);
      }
      paintMath(this.hintPanel);
    }

    makeDifficultyPanel() {
      const panel = make("details", "exam-difficulty");
      this.difficultySummary = make("summary", "", "Difficulty");
      this.difficultyFields = make("div", "exam-difficulty-fields");
      this.difficultySelects = difficultyDimensions.map(([dimension, name]) => {
        const label = make("label", "", name);
        const select = make("select");
        select.add(new Option("Unrated", ""));
        for (let score = 1; score <= 5; score++) select.add(new Option(String(score), String(score)));
        select.addEventListener("change", () => {
          const key = "difficulty." + this.sourceKey(this.question);
          const ratings = read(key, {});
          if (select.value) ratings[dimension] = Number(select.value);
          else delete ratings[dimension];
          save(key, Object.keys(ratings).length ? ratings : null);
        });
        label.append(select);
        this.difficultyFields.append(label);
        return select;
      });
      panel.append(this.difficultySummary, this.difficultyFields,
        make("p", "", "1 is low and 5 is high. Your ratings are saved in this browser."));
      panel.addEventListener("toggle", async () => {
        if (!panel.open) return;
        this.renderDifficulty();
        if (this.difficultyEstimates) return;
        try {
          this.difficultyEstimates = await index(difficultyIndex);
          if (!this.life.signal.aborted) this.renderDifficulty();
        } catch {
          // Personal ratings are still available if estimates could not load.
        }
      });
      return panel;
    }

    renderDifficulty() {
      if (!this.difficultyPanel) return;
      const question = this.question;
      this.difficultySummary.textContent = "Difficulty · Q" + questionLabel(question);
      if (!this.difficultyPanel.open) return;
      const key = this.sourceKey(question);
      const separator = key.lastIndexOf("-");
      const estimates = this.difficultyEstimates?.[key.slice(0, separator)]?.[key.slice(separator + 1)];
      const overrides = read("difficulty." + key, {});
      this.difficultySelects.forEach((select, i) => {
        select.options[0].textContent = estimates ? "Estimate (" + estimates[i] + ")" : "Unrated";
        const override = overrides[difficultyDimensions[i][0]];
        select.value = Number.isInteger(override) && override >= 1 && override <= 5 ? String(override) : "";
      });
    }

    explanationFor(question) {
      const text = this.explanations[this.sourceKey(question)];
      if (text || (this.mode !== "pdf" && !this.instantFeedback)) return text;
      const key = this.answerKey[question.n];
      const letters = Array.isArray(key) ? key.join(" or ") : key;
      return letters ? "Answer key · " + letters : "No worked solution or answer key is available for this question.";
    }

    renderExplanation() {
      if (!this.explanations) return;
      if (this.mode === "pdf") this.renderPdfExplanations();
      if (!this.explanationPanel) return;
      const question = this.question;
      const inlinePdf = this.mode === "pdf" && this.pages.get(question.page)?.anchors.has(question.n);
      const explanation = !inlinePdf && !question.openResponse &&
        (this.submitted || this.answerRevealed(question.n)) && this.explanationFor(question);
      this.explanationPanel.hidden = !explanation;
      if (!explanation) {
        this.explanationPanel.open = false;
        this.explanationBody.replaceChildren();
        this.explanationQuestion = null;
        return;
      }
      if (this.explanationQuestion === this.question) return;
      this.explanationQuestion = this.question;
      if (this.instantFeedback) this.explanationPanel.open = false;
      const label = this.instantFeedback ? "Feedback" : "Explanation";
      this.explanationSummary.textContent = label + " · Question " + questionLabel(this.question);
      this.explanationBody.replaceChildren();
      if (typeof explanation === "string") {
        this.addBlock(this.explanationBody, explanation, question, this.questionVersion, true);
      } else if (explanation && typeof explanation === "object") {
        for (const blk of explanation.blocks ?? []) {
          this.addBlock(this.explanationBody, blk, question, this.questionVersion, true);
        }
        if (!(explanation.blocks?.length) && (this.mode === "pdf" || this.instantFeedback)) {
          const key = this.answerKey[question.n];
          const letters = Array.isArray(key) ? key.join(" or ") : key;
          if (letters) this.addBlock(this.explanationBody, "Answer key · " + letters, question, this.questionVersion, true);
        }
        if (explanation.videoUrl) {
          const note = make("p", "exam-video-note");
          const vidLink = link((explanation.videoLabel ?? "Video walkthrough") + " ↗", explanation.videoUrl, "exam-original");
          vidLink.target = "_blank";
          vidLink.rel = "noopener";
          note.append(vidLink);
          this.explanationBody.append(note);
        }
      }
      paintMath(this.explanationBody);
    }

    renderPdfExplanations() {
      if (this.pdfInReview === this.submitted) return;
      this.pdfInReview = this.submitted;
      this.keepPlace(() => this.updatePdfNotes());
      this.syncExplanationButton();
    }

    syncExplanationButton() {
      if (!this.explanationToggle) return;
      this.explanationToggle.hidden = !this.content.querySelector("[data-pdf-solution]");
    }

    pdfReviewButton(label, question, blocks, className, part = "", solution = true, buttonLabel = label) {
      const title = label + " · Question " + questionLabel(question) + part;
      let card;
      const open = button(buttonLabel, () => {
        if (card) {
          dismiss();
          return;
        }
        if (!this.pdfReviewCards) {
          this.pdfReviewCards = new Map();
          const reposition = () => this.positionPdfReviewCards();
          window.addEventListener("scroll", reposition, { capture: true, passive: true, signal: this.life.signal });
          window.addEventListener("resize", reposition, { signal: this.life.signal });
          document.addEventListener("keydown", event => {
            if (event.key !== "Escape" || event.defaultPrevented || root.querySelector("dialog[open]")) return;
            const cards = [...this.pdfReviewCards.values()].filter(item => item.element.style.visibility !== "hidden");
            const current = cards.find(item => item.element.contains(document.activeElement)) ?? cards.at(-1);
            if (!current) return;
            event.preventDefault();
            current.dismiss();
          }, { capture: true, signal: this.life.signal });
        }
        card = make("section", "exam-review-card");
        card.popover = "manual";
        card.setAttribute("role", "dialog");
        const heading = make("h2", "", title);
        card.setAttribute("aria-label", title);
        const close = button("Close", dismiss, "exam-button");
        const header = make("div", "exam-review-card-header");
        header.append(heading, close);
        const body = make("div", "exam-review-card-body");
        for (const block of blocks) this.addBlock(body, block, question, this.questionVersion, true);
        card.append(header, body);
        root.append(card);
        const returnFocus = document.activeElement;
        this.pdfReviewCards.set(open, { element: card, dismiss, returnFocus });
        open.setAttribute("aria-expanded", "true");
        card.showPopover();
        paintMath(body);
        this.positionPdfReviewCards();
        close.focus({ preventScroll: true });
      }, className);
      const dismiss = () => {
        const { returnFocus } = this.pdfReviewCards.get(open);
        const hadFocus = card.contains(document.activeElement);
        card.hidePopover();
        card.remove();
        card = undefined;
        this.pdfReviewCards.delete(open);
        open.setAttribute("aria-expanded", "false");
        if (hadFocus) (returnFocus === this.explanationToggle ? returnFocus : open).focus({ preventScroll: true });
        this.positionPdfReviewCards();
      };
      open.setAttribute("aria-label", title);
      open.setAttribute("aria-haspopup", "dialog");
      open.setAttribute("aria-expanded", "false");
      if (solution) open.dataset.pdfSolution = question.n;
      return open;
    }

    positionPdfReviewCards() {
      const paper = this.content.getBoundingClientRect();
      const left = Math.max(8, paper.left + 8);
      const right = Math.min(document.documentElement.clientWidth - 8, paper.right - 8);
      const top = Math.max(8, (this.toolbar?.getBoundingClientRect().bottom ?? 0) + 8);
      const bottom = window.innerHeight - 8;
      const placed = [];
      for (const [anchor, { element }] of this.pdfReviewCards) {
        const bounds = anchor.getBoundingClientRect();
        const visible = bounds.bottom > top && bounds.top < bottom && bounds.right > left && bounds.left < right;
        element.style.visibility = visible ? "" : "hidden";
        if (!visible) continue;
        element.style.maxWidth = Math.max(0, right - left) + "px";
        const { width, height } = element.getBoundingClientRect();
        const clampX = x => Math.max(left, Math.min(right - width, x));
        const clampY = y => Math.max(top, Math.min(bottom - height, y));
        const positions = [
          [bounds.left, bounds.bottom + 6],
          [bounds.left, bounds.top - height - 6],
          [bounds.left - width - 6, bounds.top],
          [bounds.right + 6, bounds.top],
          ...placed.map(card => [card.x, card.y + card.height + 6]),
          ...placed.map(card => [card.x, card.y - height - 6]),
          [right - width, top],
          [right - width, bottom - height]
        ].map(([x, y]) => [clampX(x), clampY(y)]);
        const [x, y] = positions.find(([x, y]) => placed.every(card =>
          x + width <= card.x || card.x + card.width <= x || y + height <= card.y || card.y + card.height <= y
        )) ?? positions[0];
        placed.push({ x, y, width, height });
        element.style.left = x + "px";
        element.style.top = y + "px";
      }
    }

    keepPlace(change) {
      // Resizing earlier pages and notes should not move the current question.
      const current = this.pages.get(this.question?.page)?.anchors.get(this.question.n);
      const top = current?.getBoundingClientRect().top;
      change();
      if (current && top < window.innerHeight) {
        const shift = current.getBoundingClientRect().top - top;
        if (shift) window.scrollBy({ top: shift, behavior: "instant" });
        this.scrollAnchorY = window.scrollY;
      }
    }

    updatePdfNotes() {
      for (const page of this.pages.values()) {
        for (const question of page.questions) {
          this.updatePdfExplanation(page, question);
        }
        this.syncPageFeedback(page);
      }
    }

    updatePdfExplanation(page, question) {
      if (question.openResponse) return;
      const existing = page.feedbackPanels?.get(question.n);
      if (!this.submitted && !this.answerRevealed(question.n)) {
        existing?.panel.remove();
        page.feedbackPanels?.delete(question.n);
        return;
      }
      const text = this.explanationFor(question);
      if (!text || existing) return;
      const band = page.bands.find(item => item.question === question);
      const panel = this.makePdfFeedback(question, text);
      (page.feedbackPanels ??= new Map()).set(question.n, { panel, band });
    }

    syncPageFeedback(page) {
      const entries = page?.feedbackPanels;
      if (!entries) return;
      const boundsFor = stroke => {
        if (!this.feedbackStrokeBounds.has(stroke)) {
          this.feedbackStrokeBounds.set(stroke, inkBounds(stroke.points ?? stroke));
        }
        return this.feedbackStrokeBounds.get(stroke);
      };
      const ink = (this.drawings[page.wrapper.dataset.page] ?? []).map(stroke => {
        const bounds = boundsFor(stroke);
        const padding = feedbackInkClearance + (stroke.width ?? legacyPenWidth) / 2;
        return [bounds.top - padding, bounds.bottom + padding];
      });
      for (const question of page.questions) {
        for (const stroke of this.progressFor(question.n).ink ?? []) {
          const bounds = boundsFor(stroke);
          const padding = feedbackInkClearance + 5;
          ink.push([bounds.top - padding, bounds.bottom + padding]);
        }
      }
      for (const [number, { panel, band }] of entries) {
        const inGutter = Boolean(band && ink.some(([top, bottom]) => top <= band.end && band.end <= bottom));
        if (!panel.parentElement) {
          const target = band ? band.print.parentElement : page.anchors.get(number);
          let slot = target.querySelector(":scope > .exam-pdf-feedback-slot");
          if (!slot) {
            slot = make("div", "exam-pdf-feedback-slot");
            target.append(slot);
          }
          slot.append(panel);
        }
        if (panel.classList.contains("is-in-gutter") !== inGutter) {
          const summary = panel.querySelector("summary");
          panel.classList.toggle("is-in-gutter", inGutter);
          summary.textContent = inGutter ? (panel.open ? "▾" : "▸") : summary.dataset.title;
        }
      }
    }

    makePdfFeedback(question, text) {
      const panel = make("details", "exam-pdf-feedback");
      panel.dataset.feedbackQuestion = question.n;
      const title = this.instantFeedback ? "Feedback" : "Explanation";
      const label = title + " · Question " + questionLabel(question);
      const summary = make("summary", "exam-button", title);
      summary.dataset.title = title;
      summary.setAttribute("aria-label", label);
      summary.title = label;
      summary.dataset.pdfSolution = question.n;
      const body = make("div", "exam-review-card-body exam-pdf-feedback-body");
      const close = () => {
        panel.open = false;
        summary.focus({ preventScroll: true });
      };
      const content = make("p", "exam-typeset", text);
      const dismiss = button("×", close, "exam-button exam-pdf-feedback-close");
      dismiss.setAttribute("aria-label", "Close");
      dismiss.title = "Close " + title.toLowerCase();
      body.append(dismiss, content);
      panel.append(summary, body);
      const renderMath = () => {
        if (!panel.open) return;
        paintMath(content);
        panel.removeEventListener("toggle", renderMath);
      };
      panel.addEventListener("toggle", renderMath);
      panel.addEventListener("toggle", () => {
        if (panel.classList.contains("is-in-gutter")) summary.textContent = panel.open ? "▾" : "▸";
      });
      panel.addEventListener("keydown", event => {
        if (event.key !== "Escape" || !panel.open) return;
        event.preventDefault();
        close();
      });
      return panel;
    }

    makeInputOptions() {
      const help = make("details", "exam-shortcuts");
      const offerButtons = this.mode === "pdf" && !this.answerSheet;
      help.append(make("summary", "", offerButtons ? "Keyboard & touch" : "Keyboard shortcuts"));
      const option = (key, text, onChange) => {
        const label = make("label", "", text);
        const toggle = make("input");
        toggle.type = "checkbox";
        toggle.checked = this[key];
        toggle.addEventListener("change", () => {
          this[key] = toggle.checked;
          save(key, toggle.checked);
          onChange?.();
        });
        label.prepend(toggle);
        help.append(label);
      };
      // Some printed rows are too close together for safe touch targets at fit width.
      if (offerButtons) option("largeButtons", "Large answer buttons", () => {
        this.dockQuestion = null;
        this.refresh();
      });
      option("shortcuts", "Enable shortcuts");
      const list = make("dl");
      const lastLabel = this.exam.questions.reduce((last, question) =>
        question.choices.reduce((max, choice) => choice.label > max ? choice.label : max, last), "E");
      const keys = [
        ["A–" + lastLabel, "Choose an answer by letter"],
        ["1–9, 0", "Choose by position (0 for the tenth choice)"],
        ["←  →", "Previous or next"],
        ["Shift+B", "Bookmark"],
        ["−  +  Shift+0", "Zoom out, in, fit"]
      ];
      for (const [key, action] of keys) list.append(make("dt", "", key), make("dd", "", action));
      help.append(list);
      document.addEventListener("keydown", event => this.handleKey(event), { signal: this.life.signal });
      return help;
    }

    handleKey(event) {
      const { target, key } = event;
      if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey || event.isComposing || !(target instanceof Element) ||
          target.isContentEditable || target.closest("input, textarea, select, dialog, [popover]") ||
          (target !== document.body && !root.contains(target)) || root.querySelector("dialog[open]") ||
          (CSS.supports("selector(:popover-open)") && root.querySelector(":popover-open"))) return;
      if (key === "Escape" && this.mobile.matches && this.toolsOpen) {
        this.setToolsOpen(false);
        this.toolsToggle.focus({ preventScroll: true });
        return;
      }
      if (key === "Escape" && (this.tool === "draw" || this.tool === "erase")) {
        this.toggleTool(this.tool);
        return;
      }
      if (!event.shiftKey && (key === "ArrowLeft" || key === "ArrowRight") && target.matches(".exam-answer, .exam-choice")) {
        const wide = [...target.querySelectorAll(".exam-typeset, .exam-pdf-excerpt")].filter(el => el.scrollWidth > el.clientWidth);
        if (wide.length) {
          for (const block of wide) block.scrollBy({ left: key === "ArrowLeft" ? -60 : 60 });
          event.preventDefault();
          return;
        }
      }
      if (!this.shortcuts || event.repeat) return;
      const letter = key.toUpperCase();
      const choices = this.question.choices;
      const canChoose = !event.shiftKey && !this.submitted && !this.answerRevealed(this.question.n);
      const choice = canChoose && (/^[0-9]$/.test(key)
        ? choices[(Number(key) || 10) - 1]
        : choices.find(item => item.label === letter));
      if (event.shiftKey && letter === "B") {
        this.mark(this.question, "bookmark");
        this.live.textContent = "Question " + questionLabel(this.question) + (this.record().bookmark ? " bookmarked" : " bookmark removed");
      } else if (!event.shiftKey && (key === "ArrowLeft" || key === "ArrowRight")) {
        // Let the browser pan wide equations and a focused zoomed PDF.
        if (target.scrollWidth > target.clientWidth && target.matches(".exam-reading, .exam-typeset, .exam-pdf-excerpt")) return;
        this.goTo(this.index + (key === "ArrowLeft" ? -1 : 1));
      } else if (choice) {
        const { label } = choice;
        if (this.mode === "pdf" && !this.answerSheet) {
          const page = this.pages.get(this.question.page);
          const inline = page?.inlineAnswers?.find(row => row.question === this.question);
          const control = page?.hotspots.find(row => row.question === this.question && row.label === label) ??
            inline?.controls.find(row => row.label === label);
          control?.select.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
          this.scrollAnchorY = window.scrollY;
        }
        if (this.tool === "strike") this.strike(this.question, label);
        else this.choose(this.question, label);
        const record = this.record();
        const status = record.answer === label ? "selected" : record.strikes?.includes(label) ? "crossed out" : "cleared";
        this.live.textContent = "Question " + questionLabel(this.question) + ", " + label + " " + status;
      } else if (key === "0" || (event.shiftKey && event.code === "Digit0")) {
        this.changeZoom(0);
      } else if (["-", "+", "="].includes(key)) {
        this.changeZoom(key === "-" ? -1 : 1);
      } else return;
      event.preventDefault();
    }

    makeZoom() {
      const group = make("div", "exam-zoom");
      const pdf = this.mode === "pdf";
      group.setAttribute("role", "group");
      group.setAttribute("aria-label", pdf ? "PDF zoom" : "Question zoom");
      this.zoomOut = button("−", () => this.changeZoom(-1), "exam-button");
      this.zoomIn = button("+", () => this.changeZoom(1), "exam-button");
      this.zoomReset = button("", () => this.changeZoom(0), "exam-button");
      this.zoomOut.title = "Zoom out";
      this.zoomIn.title = "Zoom in";
      this.zoomOut.setAttribute("aria-label", this.zoomOut.title);
      this.zoomIn.setAttribute("aria-label", this.zoomIn.title);
      this.zoomReset.title = pdf ? "Fit PDF to width" : "Fit question to width";
      group.append(this.zoomOut, this.zoomReset, this.zoomIn);
      this.content.classList.add(pdf ? "exam-reading-pdf" : "exam-reading-question");
      this.content.setAttribute("role", "region");
      this.content.setAttribute("aria-label", pdf ? "Exam PDF" : "Exam question");
      this.bindPan();
      this.updateZoom();
      return group;
    }

    bindPan() {
      const view = this.content;
      let drag;
      view.addEventListener("pointerdown", event => {
        if (this.zoom <= 100 || event.pointerType !== "mouse" || event.button !== 0 ||
            event.target.closest(".exam-drawing-surface") ||
            event.target.closest("a, input, textarea, select, summary, .exam-cross, .exam-pdf-number, .exam-pdf-explanation, .exam-pdf-feedback, .exam-response, .exam-pdf-box-bar")) return;
        drag = { id: event.pointerId, x: event.clientX, left: view.scrollLeft };
      });
      view.addEventListener("pointermove", event => {
        if (!drag || drag.id !== event.pointerId || !(event.buttons & 1)) return;
        const delta = drag.x - event.clientX;
        if (!view.hasPointerCapture(drag.id)) {
          if (Math.abs(delta) < 5) return;
          // Capturing only after a drag leaves a normal answer click intact.
          view.setPointerCapture(drag.id);
        }
        view.scrollLeft = drag.left + delta;
      });
      const end = () => { drag = null; };
      view.addEventListener("pointerup", end);
      view.addEventListener("pointercancel", end);
    }

    updateZoom() {
      const percent = this.zoom + "%";
      this.zoomReset.textContent = percent;
      this.zoomReset.setAttribute("aria-label", percent + " · " + this.zoomReset.title);
      this.zoomOut.disabled = this.zoom === zoomLevels[0];
      this.zoomIn.disabled = this.zoom === zoomLevels.at(-1);
      if (this.mode === "pdf") this.content.style.setProperty("--exam-page-width", percent);
      else this.content.style.setProperty("--exam-question-zoom", this.zoom / 100);
      this.content.classList.toggle("is-zoomed", this.zoom > 100);
      if (this.zoom > 100) this.content.tabIndex = 0;
      else this.content.removeAttribute("tabindex");
    }

    changeZoom(step) {
      const next = step ? zoomLevels[zoomLevels.indexOf(this.zoom) + step] : 100;
      if (!next || next === this.zoom) return;
      const view = this.content;
      const old = this.zoom;
      const x = view.scrollLeft;
      const bar = this.mobile.matches && this.sidebar ? this.sidebar : this.toolbar;
      const top = Math.max(0, bar.getBoundingClientRect().bottom);
      let line = this.questionInkPage?.wrapper;
      if (this.mode === "pdf") {
        const page = [...this.pages.values()].find(p => p.wrapper.getBoundingClientRect().bottom > top);
        line = page?.bands.find(b => b.print.getBoundingClientRect().bottom > top)?.print ?? page?.wrapper;
      }
      const before = line?.getBoundingClientRect();
      this.zoom = next;
      this.updateZoom();
      save(this.zoomKey, next);
      // Anchor the first visible line, even when zooming halfway through a long page.
      if (before && before.height > 0) {
        const after = line.getBoundingClientRect();
        const offset = Math.max(0, (top - before.top) / before.height);
        window.scrollBy({ top: after.top - before.top + (after.height - before.height) * offset, behavior: "instant" });
      }
      view.scrollLeft = this.mode === "pdf" && old <= 100 ? view.scrollWidth * .09 : x * next / old;
      this.scrollAnchorY = window.scrollY;
      if (this.live) this.live.textContent = (this.mode === "pdf" ? "PDF zoom " : "Question zoom ") + next + "%";
    }

    makeTimer() {
      this.timerPanel = make("div", "exam-timer");
      const duration = this.formatTime(examTimeLimit(this.exam));
      this.timerKey = this.attemptKey + ".timer";
      this.timer = read(this.timerKey, null);
      if (this.startTimerOnMount && !this.timer) this.beginTimer();
      this.timerDisplay = make("span", "exam-timer-display");
      this.timerDisplay.setAttribute("role", "timer");
      this.timerDisplay.tabIndex = -1;
      this.startTimer = button("Start · " + duration, () => {
        this.beginTimer();
        this.updateTimer();
        this.timerDisplay.focus({ preventScroll: true });
      }, "exam-button");
      this.startTimer.setAttribute("aria-label", "Start exam timer (" + duration + ")");
      this.pauseTimer = button("", () => this.toggleTimerPause(), "exam-button exam-timer-toggle");
      this.timerPanel.append(this.startTimer, this.timerDisplay, this.pauseTimer);
      this.updateTimer();
      return this.timerPanel;
    }

    beginTimer() {
      this.timer = { deadline: Date.now() + examTimeLimit(this.exam) };
      this.saveAttempt(this.timerKey, this.timer);
    }

    toggleTimerPause() {
      const timer = this.timer;
      if (!timer || this.submitted || timer.stoppedAt != null) return;
      const now = Date.now();
      if (timer.pausedAt != null) {
        timer.deadline += now - timer.pausedAt;
        delete timer.pausedAt;
        this.live.textContent = "Timer resumed.";
      } else if (timer.deadline > now) {
        timer.pausedAt = now;
        this.live.textContent = "Timer paused.";
      }
      this.saveAttempt(this.timerKey, timer);
      this.updateTimer();
    }

    formatTime(milliseconds) {
      const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
      const hours = Math.floor(seconds / 3600);
      const minutes = Math.floor(seconds / 60) % 60;
      return [hours, minutes, seconds % 60].map((value, index) =>
        index === 0 ? String(value) : String(value).padStart(2, "0")).join(":");
    }

    updateTimer() {
      if (!this.timerDisplay) return;
      if (this.finishTimedExam()) return;
      const timer = this.timer;
      this.startTimer.hidden = this.submitted || Boolean(timer);
      this.timerDisplay.hidden = !timer;
      this.timerPanel.hidden = this.startTimer.hidden && this.timerDisplay.hidden;
      const stopped = this.submitted || timer?.stoppedAt != null;
      const paused = timer?.pausedAt != null;
      const remaining = timer ? timer.deadline - (timer.stoppedAt ?? timer.pausedAt ?? Date.now()) : 0;
      this.pauseTimer.hidden = stopped || remaining <= 0;
      const action = paused ? "Resume" : "Pause";
      if (this.pauseTimer.title !== action) {
        this.pauseTimer.title = action;
        this.pauseTimer.setAttribute("aria-label", action);
        this.pauseTimer.classList.toggle("is-paused", paused);
      }
      const status = remaining <= 0 ? "Time’s up" : stopped ? "Left at submission" : paused ? "Paused" : "Time left";
      const display = remaining <= 0 ? status : this.formatTime(remaining);
      if (this.timerDisplay.textContent !== display || this.timerDisplay.getAttribute("aria-label") !== status) {
        this.timerDisplay.textContent = display;
        this.timerDisplay.setAttribute("aria-label", status);
        this.timerDisplay.title = status;
      }
      const running = !stopped && !paused && remaining > 0;
      if (running && !this.timerInterval) {
        this.timerInterval = setInterval(() => this.updateTimer(), 250);
      } else if (!running && this.timerInterval) {
        clearInterval(this.timerInterval);
        this.timerInterval = null;
        if (remaining <= 0 && timer && !stopped) this.live.textContent = "Time’s up.";
      }
    }

    mount() {
      const subject = this.subject;
      this.mobile = matchMedia("(max-width: 900px)");
      this.live = make("span", "exam-sr-only");
      this.live.setAttribute("role", "status");
      const header = archiveHeader(this.exam.label, subjectName(subject) + " · " + courseNumber(subject),
        this.exam.back ?? { label: "← " + subjectName(subject), href: subjectUrl(subject) }, this.isStudy);
      this.storageNotice = make("p", "exam-storage-notice");
      this.storageNotice.setAttribute("role", "alert");
      this.updateStorageNotice();
      if (this.attemptMode) {
        const label = { timed: "Timed exam", untimed: "Untimed exam", instant: "Instant feedback" }[this.attemptMode];
        const mode = make("p", "exam-attempt-mode", label + " · ");
        mode.append(link("Exam modes", examUrl(subject, this.exam) + "/start", "exam-back"));
        header.firstElementChild.append(mode);
      }
      const keyNote = answerKeyNote(this.exam.answerKeyProvenance);
      if (keyNote) header.firstElementChild.append(keyNote);
      if (this.exam.missingQuestions?.length) {
        const numbers = this.exam.missingQuestions;
        const label = numbers.length === 1 ? "Question " : "Questions ";
        const verb = numbers.length === 1 ? " is" : " are";
        header.firstElementChild.append(make("p", "exam-key-note",
          label + numbers.join(", ") + verb + " missing from the archived PDF."));
      }

      const toolbar = this.isStudy ? null : make("div", "exam-toolbar");
      this.toolbar = toolbar;
      const controls = toolbar ? [toolbar] : [];
      this.content = make("div", "exam-reading");
      if (toolbar) {
        const modes = make("nav", "exam-modes");
        modes.setAttribute("aria-label", "Exam layout");
        const url = examUrl(subject, this.exam) + (this.attemptMode ? "/" + this.attemptMode : "");
        const pdf = link("Scrollable PDF", url, "exam-button");
        const single = link("Question by question", url + "/question", "exam-button");
        for (const [item, short] of [[pdf, "PDF"], [single, "Questions"]]) {
          item.setAttribute("aria-label", item.textContent);
          item.replaceChildren(make("span", "exam-mode-long", item.textContent), make("span", "exam-mode-short", short));
        }
        (this.mode === "pdf" ? pdf : single).setAttribute("aria-current", "page");
        if (this.hasPdf) modes.append(pdf);
        if (this.hasQuestionView) modes.append(single);
        const sourceHref = examSourceUrl(this.exam);
        this.settings = make("div", "exam-settings");
        if (sourceHref) {
          const originalLabel = this.hasPdf
            ? "Open original PDF ↗"
            : (subject.sourceName ? "View on " + subject.sourceName + " ↗" : "View original exam ↗");
          const original = link(originalLabel, sourceHref, "exam-original");
          original.target = "_blank";
          original.rel = "noopener";
          this.settings.append(original);
        }
        if (this.exam.solutionPdf) {
          const sol = link("Solution PDF ↗", this.exam.solutionPdf, "exam-original");
          sol.target = "_blank";
          sol.rel = "noopener";
          this.solutionLink = sol;
          this.settings.append(sol);
        }
        toolbar.append(modes);
        toolbar.append(this.makeZoom(), this.makeDrawingTools());
        if (this.mode === "pdf") {
          const insert = button("Insert scrap page", () => this.addScrapPage(this.viewedPdfPage()), "exam-button exam-insert-scrap");
          insert.title = "Insert a blank page after the exam page you are viewing";
          toolbar.append(insert);
        }
        if (!this.attemptMode || this.attemptMode === "timed") toolbar.append(this.makeTimer());
        toolbar.append(themeField(), this.settings);
      } else {
        const drawingBar = make("div", "exam-toolbar");
        drawingBar.append(this.makeZoom(), this.makeDrawingTools());
        controls.push(drawingBar);
        this.toolbar = drawingBar;
      }
      this.toolbar.append(this.storageNotice);
      const layout = make("div", this.mode === "question" ? "exam-layout exam-layout-question" : "exam-layout");
      // A direct link can resume a running timer. Keep the tour available without interrupting it.
      const autoTour = !this.timer || Boolean(this.timer.pausedAt || this.timer.stoppedAt || this.timer.deadline <= Date.now());
      if (this.isStudy) layout.classList.add("exam-layout-study");
      if (!this.exam.questions.length) {
        layout.classList.add("exam-layout-pdf-only");
        this.buildPages();
        layout.append(this.content);
        root.replaceChildren(header, ...controls, layout, archiveDisclaimer(subject), this.live);
        this.refresh();
        this.measureControls(layout);
        mountExamTour(header, this, autoTour);
        return;
      }
      const sidebar = make("aside", "exam-sidebar");
      this.sidebar = sidebar;
      sidebar.setAttribute("aria-label", "Exam controls");
      this.tools = make("div", "exam-tools");
      this.tools.id = "exam-tools";
      const nav = make("nav", "exam-question-nav");
      if (this.exam.questions.some(q => q.label && String(q.label).includes("."))) nav.classList.add("is-labeled");
      this.questionNav = nav;
      nav.setAttribute("aria-label", this.answerSheet ? "Choose a question on the answer sheet" : "Jump to a question");
      this.jumpButtons = new Map(this.exam.questions.map((question, index) => [
        question.n, button(questionLabel(question), () => this.goTo(index), "exam-jump")
      ]));
      nav.append(...this.jumpButtons.values());

      const actions = make("div", "exam-actions");
      this.markButtons = {
        bookmark: button("Bookmark", () => this.mark(this.question, "bookmark"), "exam-button")
      };
      actions.append(...Object.values(this.markButtons));
      this.previousButtons = [];
      this.nextButtons = [];
      const mobileBar = make("div", "exam-mobile-bar");
      this.toolsToggle = button("Questions & tools", () => this.setToolsOpen(!this.toolsOpen), "exam-button");
      this.toolsToggle.setAttribute("aria-controls", this.tools.id);
      mobileBar.append(this.makePaging(true), this.toolsToggle);
      this.setToolsOpen(false);
      document.addEventListener("click", event => {
        if (this.mobile.matches && this.toolsOpen && !sidebar.contains(event.target) &&
            !event.target.closest("[popover], dialog")) {
          this.setToolsOpen(false);
        }
      }, { signal: this.life.signal });
      if (this.mode === "pdf") {
        this.dock = make("div", "exam-answer-dock");
        this.strikeButton = button("Cross out", () => this.toggleTool("strike"), "exam-button");
        actions.append(this.strikeButton);
        if (!this.answerSheet) {
          this.strikeButton.title = "Click choices on the PDF to cross them out or restore them";
          this.clearInkButton = button("Clear drawing", () => {
            const question = this.question;
            this.update(question, record => { delete record.ink; });
            this.refreshInk(question.page);
          }, "exam-button");
          actions.append(this.clearInkButton);
        }
        this.buildPages();
      } else {
        this.renderQuestion();
        this.bindDrawing();
        this.content.insertBefore(this.makePaging(), this.content.querySelector(".exam-question-source"));
      }
      const submission = make("div", "exam-submission");
      const submissionActions = make("div", "exam-submission-actions");
      this.submitButton = button(this.isStudy ? "Submit practice" : "Submit exam", () => this.submit(), "exam-button exam-submit");
      const resetButton = button(this.isStudy ? "Reset practice" : "Reset exam", () => this.reset(), "exam-button");
      this.result = make("div", "exam-result");
      this.result.setAttribute("role", "status");
      this.result.tabIndex = -1;
      this.reviewTools = make("div", "exam-review-tools");
      submissionActions.append(this.submitButton, resetButton);
      submission.append(submissionActions);
      sidebar.append(mobileBar, this.result);
      if (!this.isStudy && this.hasPdf) {
        const exportActions = make("div", "exam-export-actions");
        const downloads = make("div", "exam-submission-actions");
        const originalName = this.exam.id + "-original.pdf";
        const originalPdf = this.exam.originalPdf ?? this.exam.pdf;
        const originalExport = hasPdfShare()
          ? button("Export original PDF", () => this.exportPdf(originalExport, async () => {
            const response = await fetch(originalPdf, { signal: this.life.signal });
            if (!response.ok) throw new Error("Could not load the original exam PDF.");
            return new File([await response.blob()], originalName, { type: "application/pdf" });
          }), "exam-button")
          : link("Export original PDF", originalPdf, "exam-button");
        if (originalExport instanceof HTMLAnchorElement) {
          if (isIPad()) {
            originalExport.target = "_blank";
            originalExport.rel = "noopener";
          } else originalExport.download = originalName;
        }
        this.exportButton = button(exportWorkLabel, () => this.exportPdf(this.exportButton, () => this.workPdf()), "exam-button");
        this.exportStatus = make("span", "exam-export-status");
        this.exportStatus.setAttribute("role", "status");
        downloads.append(this.exportButton, originalExport);
        exportActions.append(downloads, this.exportStatus);
        sidebar.append(exportActions);
      }
      sidebar.append(this.tools);
      this.tools.append(this.reviewTools);
      if (this.answerSheet) this.tools.append(make("h2", "", "Answer sheet"));
      if (subject.referenceSheet) this.tools.append(referenceSheet(subject.referenceSheet));
      this.tools.append(nav, this.makePaging());
      if (this.manualAnswerSheet) {
        const sheetActions = make("div", "exam-manual-answer-sheet");
        this.addManualQuestionButton = button("Add question", () => this.addManualQuestion(), "exam-button");
        sheetActions.append(this.addManualQuestionButton, make("p", "", "Match the printed question numbers. Next adds a question when you reach the end."));
        this.tools.append(sheetActions);
      }
      if (this.instantFeedback || (subject.explanationsManifest && this.mode === "question")) {
        this.explanationPanel = make("details", "exam-explanation");
        this.explanationPanel.hidden = true;
        this.explanationSummary = make("summary");
        this.explanationBody = make("div", "exam-explanation-body");
        this.explanationPanel.append(this.explanationSummary, this.explanationBody);
        if (this.instantFeedback && this.mode === "question") {
          this.content.querySelector(".exam-choices")?.after(this.explanationPanel);
        } else this.tools.append(this.explanationPanel);
      }
      if (this.answerSheet) {
        this.activeNumber = make("h2", "exam-current");
        this.tools.append(this.activeNumber);
      }
      if (this.dock) this.tools.append(this.dock);
      this.tools.append(actions);
      if (subject.studyManifest && subject.hintsManifest) {
        this.hintPanel = make("div", "exam-hints");
        this.hintPanel.hidden = true;
        this.tools.append(this.hintPanel);
      }
      this.tools.append(submission);
      if (showDifficultyRatings) {
        this.difficultyPanel = this.makeDifficultyPanel();
        this.tools.append(this.difficultyPanel);
      }
      this.tools.append(this.makeInputOptions());
      const arrange = () => {
        if (this.settings) (this.mobile.matches ? this.tools : toolbar).append(this.settings);
        if (this.dock) {
          if (this.mobile.matches) this.tools.before(this.dock);
          else actions.before(this.dock);
        }
      };
      arrange();
      this.mobile.addEventListener("change", arrange, { signal: this.life.signal });
      layout.append(sidebar, this.content);
      root.replaceChildren(header, ...controls, layout, archiveDisclaimer(subject), this.live);
      window.addEventListener("storage", event => {
        if (event.key === storagePrefix + this.attemptKey + ".submission") {
          if (event.newValue === "null" && event.oldValue !== "null") {
            open(location.hash.replace(/^#exams\/?/, ""));
            return;
          }
          this.syncSubmission();
        }
        if (this.timerKey && event.key === storagePrefix + this.timerKey) {
          this.timer = read(this.timerKey, null);
          this.updateTimer();
        }
      }, { signal: this.life.signal });
      this.measureControls(layout);
      if (this.mode === "pdf" && this.zoom > 100) this.content.scrollLeft = this.content.scrollWidth * .09;
      if (this.submitted) this.renderResult();
      else if (!Object.keys(this.answerKey).length && this.openResponses.size < this.exam.questions.length) {
        this.result.textContent = this.openResponses.size ? "No multiple-choice key available." : "No answer key available.";
      }
      const showKeyOnly = this.mode === "pdf" || this.instantFeedback;
      if (showKeyOnly && !subject.explanationsManifest) this.explanations = {};
      this.refresh();
      this.submitIfComplete();
      this.finishTimedExam();
      if (this.hintPanel) this.loadHints();
      if (subject.explanationsManifest) {
        index(subject.explanationsManifest).then(explanations => {
          if (this.life.signal.aborted) return;
          this.explanations = explanations;
          this.renderExplanation();
        }).catch(error => {
          if (this.life.signal.aborted) return;
          console.warn("Could not load exam explanations.", error);
          if (showKeyOnly) {
            this.explanations = {};
            this.renderExplanation();
          }
        });
      }
      if (this.mode === "pdf" && this.hasQuestionView && !this.finishTourPreview) {
        if (this.index !== 0) this.setIndex(this.index, { scroll: true });
        this.bindScroll();
      }
      if (!this.isStudy) mountExamTour(header, this, autoTour);
    }

    setToolsOpen(open) {
      this.toolsOpen = open;
      this.toolsToggle.setAttribute("aria-expanded", String(open));
      this.sidebar.classList.toggle("is-expanded", open);
      this.sidebar.scrollTop = 0;
      this.updateOffsets?.();
    }

    measureControls(layout) {
      let previousOffset;
      const update = () => {
        const toolbar = this.toolbar?.offsetHeight ?? 0;
        const sidebar = this.sidebar?.offsetHeight ?? 0;
        layout.style.setProperty("--exam-toolbar-height", toolbar + "px");
        layout.style.setProperty("--exam-sidebar-height", sidebar + "px");
        // The score, hints and written response field can resize the sticky
        // controls after a jump. Preserve the jump without interrupting reading.
        const offset = toolbar + (this.mobile.matches ? sidebar : 0);
        if (this.mode === "pdf" && this.question && previousOffset !== undefined && offset !== previousOffset) {
          const anchor = this.pages.get(this.question.page)?.anchors.get(this.question.n);
          const gap = anchor?.getBoundingClientRect().top - previousOffset;
          if (gap >= -1 && gap <= 18) {
            anchor.scrollIntoView({ block: "start", behavior: "instant" });
            this.scrollAnchorY = window.scrollY;
          }
        }
        previousOffset = offset;
      };
      this.updateOffsets = update;
      update();
      this.controlsObserver = new ResizeObserver(update);
      if (this.toolbar) this.controlsObserver.observe(this.toolbar);
      if (this.sidebar) this.controlsObserver.observe(this.sidebar);
    }

    bindScroll() {
      let pending = false;
      const sync = () => {
        pending = false;
        // Ignore the exact position we scrolled to, including jumps clamped at
        // the end of an exam. A manual scroll can take over immediately.
        if (this.life.signal.aborted || this.tour?.open || window.scrollY === this.scrollAnchorY) return;
        this.scrollAnchorY = window.scrollY;
        const questions = this.exam.questions;
        if (!questions.length) return;
        const stackedMobile = this.mobile.matches;
        const controls = stackedMobile ? this.sidebar : this.toolbar;
        const topBound = Math.max(0, controls?.getBoundingClientRect().bottom ?? 0);
        const focusY = topBound + Math.min(120, Math.max(36, (window.innerHeight - topBound) * .25));
        let match = -1;
        let bestDist = Infinity;
        for (let i = 0; i < questions.length; i++) {
          const q = questions[i];
          const anchor = this.pages.get(q.page)?.anchors.get(q.n);
          if (!anchor) continue;
          const rect = anchor.getBoundingClientRect();
          if (rect.bottom <= topBound + 8 || rect.top >= window.innerHeight - 20) continue;
          if (rect.top <= focusY && rect.bottom >= focusY) {
            match = i;
            break;
          }
          const dist = focusY < rect.top ? rect.top - focusY : focusY - rect.bottom;
          if (dist < bestDist) {
            bestDist = dist;
            match = i;
          }
        }
        if (match !== -1 && match !== this.index) {
          this.setIndex(match);
        }
      };
      window.addEventListener("scroll", () => {
        if (pending) return;
        pending = true;
        requestAnimationFrame(sync);
      }, { passive: true, signal: this.life.signal });
    }

    toggleTool(tool) {
      this.tool = this.tool === tool ? "answer" : tool;
      this.refresh();
    }

    responsePanel(question) {
      const panel = make("section", "exam-response");
      panel.setAttribute("aria-label", "Open response for question " + question.n);
      const { answer = [], solution = [] } = question.openResponse;
      if (this.mode === "question" && !answer.length && !solution.length) {
        this.renderChoices(panel, question, false, this.questionVersion);
        return panel;
      }
      const add = (label, lines, className) => {
        const details = make("details", className);
        const summary = make("summary");
        const update = () => {
          summary.textContent = (details.open ? "Hide " : "Show ") + label;
          summary.setAttribute("aria-label", summary.textContent + " for question " + question.n);
        };
        update();
        details.append(summary);
        for (const line of lines) this.addBlock(details, line, question, this.questionVersion, true);
        details.addEventListener("toggle", update);
        panel.append(details);
      };
      // Retain access to work saved before these questions switched to self-check.
      const saved = this.progressFor(question.n).answer;
      if (saved) add("saved answer", [saved], "exam-saved-response");
      if (this.mode === "pdf") {
        if (!answer.length && !solution.length) return panel;
        const actions = make("div", "exam-submission-actions");
        if (answer.length) actions.append(this.pdfReviewButton("Answer", question, answer, "exam-button", "", false));
        if (solution.length) actions.append(this.pdfReviewButton("Solution", question, solution, "exam-button"));
        panel.append(actions);
        paintMath(panel);
      } else {
        if (answer.length) add("answer", answer, "exam-response-answer");
        if (solution.length) add("solution", solution, "exam-response-solution");
      }
      return panel;
    }

    renderQuestion() {
      const question = this.question;
      const card = make("article", "exam-question");
      const heading = make("h2", "", "Question " + questionLabel(question));
      heading.tabIndex = -1;
      this.questionHeading = heading;
      this.questionCard = card;
      const prompt = make("div", "exam-prompt");
      const version = ++this.questionVersion;
      for (const part of question.prompt) this.addBlock(prompt, part, question, version);
      card.append(heading);
      if (question.sourceExam) {
        card.append(make("p", "exam-source-label", question.sourceExam + " · Question " + question.sourceQuestion));
        const keyNote = answerKeyNote(question.answerKeyProvenance);
        if (keyNote) card.append(keyNote);
      }
      card.append(prompt);
      this.writtenInput = null;
      const choices = question.openResponse ? this.responsePanel(question) : make("section", "exam-choices");
      this.choiceControls = [];
      if (!question.openResponse) {
        choices.setAttribute("aria-label", "Answer");
        this.choiceControls = this.renderChoices(choices, question, false, version);
      }
      const oldPaging = this.content.querySelector(".exam-paging");
      const hasSourcePdf = Boolean(question.sourcePdf ?? this.exam.pdf);
      const sourceHref = question.restored ? this.exam.pdf : question.sourceUrl ?? examSourceUrl(this.exam);
      const sourcePage = question.originalPage ?? question.page;
      const original = sourceHref ? link(
        question.restored ? "Open the reconstructed page ↗" :
          hasSourcePdf ? "Check this question in the original PDF ↗" :
          (this.subject.sourceName ? "View on " + this.subject.sourceName + " ↗" : "View original question ↗"),
        hasSourcePdf && sourcePage ? sourceHref + "#page=" + sourcePage : sourceHref,
        "exam-original exam-question-source"
      ) : null;
      if (original) {
        original.target = "_blank";
        original.rel = "noopener";
      }
      const paper = make("div", "exam-question-paper");
      paper.append(card, choices);
      this.content.replaceChildren(paper);
      if (question.written?.length) {
        const written = make("section", "exam-question");
        written.setAttribute("aria-label", "Written answer question");
        const body = make("div", "exam-prompt");
        for (const part of question.written) this.addBlock(body, part, question, version);
        written.append(body);
        paper.append(written);
      }
      if (this.instantFeedback && this.explanationPanel && !question.openResponse) {
        this.content.append(this.explanationPanel);
      }
      if (oldPaging) this.content.append(oldPaging);
      if (original) this.content.append(original);
      paintMath(this.content);
      this.watchWideBlocks();
      this.mountQuestionInk(paper, question);
    }

    mountQuestionInk(paper, question) {
      this.cancelDrawing?.();
      this.setLassoSelection(null);
      const key = this.questionKeys[question.n];
      let history = this.questionDrawingHistory.get(key);
      if (!history) {
        history = { undo: [], redo: [] };
        this.questionDrawingHistory.set(key, history);
      }
      this.drawingHistory = history.undo;
      this.drawingRedo = history.redo;
      this.updateDrawingHistoryControls();
      const page = { wrapper: paper, bands: [], width: 1000, height: 1000, hotspots: [], question };
      page.drawingSurfaces = this.makeDrawingSurfaces(page);
      this.questionInkPage = page;
      this.paintDrawing(page, this.drawings[key] ?? []);
    }

    watchWideBlocks() {
      // Keep normal text out of the tab order. A wide equation or PDF excerpt
      // gets its own keyboard stop only while it needs horizontal scrolling.
      this.promptObserver ??= new ResizeObserver(entries => {
        for (const { target } of entries) {
          if (target.scrollWidth > target.clientWidth) target.tabIndex = 0;
          else target.removeAttribute("tabindex");
        }
      });
      this.promptObserver.disconnect();
      for (const block of this.content.querySelectorAll(".exam-prompt :is(.exam-typeset, .exam-pdf-excerpt, .exam-code:not(.exam-code-editor), .exam-code-scroller, .exam-table-wrap), .exam-response :is(.exam-typeset, .exam-code:not(.exam-code-editor), .exam-code-scroller, .exam-table-wrap)")) {
        this.promptObserver.observe(block);
      }
    }

    renderChoices(parent, question, compact, version) {
      this.writtenInput = null;
      parent.replaceChildren(...(!compact && question.choices.length ? [make("h3", "", "Answer choices")] : []));
      if (!compact && question.source) {
        parent.append(make("p", "exam-source-note", "Use the choices shown in the original excerpt above."));
      }
      if (!question.choices.length) {
        const field = make("textarea", "exam-written");
        field.value = this.record(question).answer ?? "";
        field.rows = compact ? 2 : 4;
        field.setAttribute("aria-label", "Answer for question " + question.n);
        field.placeholder = "Type your answer";
        field.readOnly = this.submitted;
        field.addEventListener("input", () => {
          if (this.finishTimedExam() || this.submitted) field.value = this.progressFor(question.n).answer ?? "";
          else this.update(question, record => { record.answer = field.value; });
        });
        field.addEventListener("change", () => this.submitIfComplete());
        this.writtenInput = field;
        parent.append(field);
        return [];
      }
      const list = make("div", compact ? "exam-bubbles" : "exam-answer-list");
      if (compact) list.style.setProperty("--answer-columns", Math.max(1, Math.min(6, question.choices.length)));
      const hasTextChoice = !compact && question.choices.some(choice => choice.blocks?.some(part => typeof part === "string"));
      const sourceFontSizes = hasTextChoice
        ? question.choices.map(({ marker }) => marker ? marker[3] - marker[1] : 0)
        : [];
      const fallbackFontSize = sourceFontSizes.find(size => size >= 6) ?? 12;
      const controls = question.choices.map(({ label, blocks }, index) => {
        const row = make("div", "exam-choice");
        const select = button("", () => {
          if (compact && this.question !== question) this.setIndex(this.exam.questions.indexOf(question));
          if (compact && this.tool === "strike") this.strike(question, label);
          else this.choose(question, label);
        }, "exam-answer");
        select.setAttribute("aria-label", "Select " + label + " for question " + question.n);
        select.append(make("span", "exam-letter", label));
        const cross = event => {
          event.preventDefault();
          this.strike(question, label);
        };
        select.addEventListener("contextmenu", cross);
        row.append(select);
        let strike, body;
        if (!compact) {
          body = make("span", "exam-answer-content");
          const sourceFontSize = sourceFontSizes[index] >= 6 ? sourceFontSizes[index] : fallbackFontSize;
          for (const part of blocks) this.addBlock(body, part, question, version, false, hasTextChoice ? sourceFontSize : 0);
          select.append(body);
          strike = button("×", cross, "exam-cross");
          strike.setAttribute("aria-label", "Cross out choice " + label);
          strike.title = "Cross out choice " + label;
          row.append(strike);
        }
        const status = describeChoice(select, question, label, body, compact);
        list.append(row);
        return { label, select, strike, wrapper: row, status };
      });
      parent.append(list);
      return controls;
    }

    addBlock(parent, part, question, version, asParagraph = false, sourceFontSize = 0) {
      if (typeof part === "string") {
        parent.append(make(asParagraph ? "p" : "span", "exam-typeset", part));
        return;
      }
      if (part.inline) {
        const container = make(asParagraph ? "p" : "span", "exam-typeset");
        for (const seg of part.inline) {
          if (typeof seg === "string") container.append(document.createTextNode(seg));
          else if (seg?.code !== undefined) container.append(make("code", "exam-inline-code", seg.code));
          else if (seg?.bold !== undefined) container.append(make("strong", "", seg.bold));
        }
        parent.append(container);
        return;
      }
      if (part.code !== undefined) {
        parent.append(buildCodeBlock(part));
        return;
      }
      if (part.image) {
        const fig = make("figure", "exam-figure");
        const img = make("img");
        img.src = part.image;
        img.alt = part.alt ?? "Exam diagram";
        img.loading = "lazy";
        fig.append(img);
        parent.append(fig);
        return;
      }
      if (part.table) {
        const wrap = make("div", "exam-table-wrap");
        const table = make("table", "exam-table");
        if (part.table.caption) table.append(make("caption", "exam-typeset", part.table.caption));
        const headerRows = part.table.headerRows ?? 0;
        const rows = part.table.rows ?? [];
        const addSection = (tag, slice, isHeader) => {
          if (!slice.length) return;
          const sec = make(tag);
          for (const row of slice) {
            const tr = make("tr");
            for (const cell of row) {
              const td = make(isHeader ? "th" : "td");
              const text = typeof cell === "string" ? cell : (cell?.text ?? "");
              if (typeof cell === "object" && cell) {
                if (cell.rowSpan > 1) td.rowSpan = cell.rowSpan;
                if (cell.colSpan > 1) td.colSpan = cell.colSpan;
              }
              td.append(make("span", "exam-typeset", text));
              tr.append(td);
            }
            sec.append(tr);
          }
          table.append(sec);
        };
        if (headerRows > 0) addSection("thead", rows.slice(0, headerRows), true);
        addSection("tbody", rows.slice(headerRows), false);
        wrap.append(table);
        parent.append(wrap);
        return;
      }
      const figure = make("span", "exam-pdf-crop");
      const [x0, y0, x1, y1] = part.crop;
      if (!(x1 > x0 && y1 > y0)) return;
      const isFigure = Boolean(part.alt);
      const displayWidth = Math.round((x1 - x0) * (isFigure ? 1.32 : 1.6));
      // The printed label gives the font scale independently of the crop height.
      const textExcerpt = !isFigure && sourceFontSize >= 6;
      figure.style.setProperty("--crop-width", textExcerpt ? (x1 - x0) / sourceFontSize + "em" : displayWidth + "px");
      figure.style.aspectRatio = (x1 - x0) + " / " + (y1 - y0);
      if (isFigure) parent.append(figure);
      else {
        const excerpt = make("span", "exam-pdf-excerpt");
        excerpt.append(figure);
        parent.append(excerpt);
      }
      const sourcePdf = question.sourcePdf ?? this.exam.pdf;
      this.page(question.page, sourcePdf).then(async page => {
        if (version !== this.questionVersion || this.life.signal.aborted || !figure.isConnected) return;
        const canvas = make("canvas", "exam-pdf-surface");
        canvas.setAttribute("role", "img");
        canvas.setAttribute("aria-label", part.alt ?? "Excerpt from the original exam");
        const pixelWidth = Math.max(displayWidth, figure.offsetWidth) * devicePixelRatio;
        const scale = pdfScale(x1 - x0, y1 - y0, Math.max((x1 - x0) * 2.3, pixelWidth));
        const viewport = page.getViewport({ scale });
        canvas.width = Math.ceil((x1 - x0) * scale);
        canvas.height = Math.ceil((y1 - y0) * scale);
        await page.render({ canvas, viewport, transform: [1, 0, 0, 1, -x0 * scale, -y0 * scale] }).promise;
        if (figure.isConnected && !this.life.signal.aborted) figure.replaceChildren(canvas);
      }).catch(error => {
        if (!this.life.signal.aborted && figure.isConnected) {
          console.error(error);
          figure.replaceChildren(make("span", "", "Image unavailable. Open the original PDF to view it."));
        }
      });
    }

    async document(sourcePdf) {
      const version = this.documentVersion;
      this.documentPromise ??= pdfjs().then(library => {
        if (this.life.signal.aborted || version !== this.documentVersion) throw new DOMException("Reader closed", "AbortError");
        this.loading = library.getDocument({
          url: new URL(sourcePdf, document.baseURI).href,
          cMapUrl: new URL("cmaps/", vendor).href,
          standardFontDataUrl: new URL("standard_fonts/", vendor).href,
          wasmUrl: new URL("wasm/", vendor).href,
          isEvalSupported: false
        });
        return this.loading.promise;
      });
      return this.documentPromise;
    }

    page(number, sourcePdf = this.exam.pdf) {
      if (sourcePdf !== this.documentSource) {
        this.loading?.destroy().catch(() => {});
        this.loading = undefined;
        this.documentPromise = undefined;
        this.documentSource = sourcePdf;
        this.documentVersion++;
        this.pageTasks.clear();
      }
      if (!this.pageTasks.has(number)) this.pageTasks.set(number, this.document(sourcePdf).then(doc => doc.getPage(number)));
      return this.pageTasks.get(number);
    }

    buildPages() {
      // Tabbing into another problem should also move the shortcut and bookmark target.
      this.content.addEventListener("focusin", event => {
        const target = event.target.closest("[data-question-index]");
        if (!target || !(target.matches(".exam-response") || event.target.matches(":focus-visible"))) return;
        const index = Number(target.dataset.questionIndex);
        this.scrollAnchorY = window.scrollY;
        if (index !== this.index) this.setIndex(index);
      });
      const nearbyPages = new Set();
      this.observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
          const wrapper = entry.target;
          const number = Number(wrapper.dataset.page);
          if (entry.isIntersecting) {
            nearbyPages.add(wrapper);
            this.renderPage(number, wrapper);
          } else if (nearbyPages.delete(wrapper)) {
            const state = this.pages.get(number);
            state.renderRequest?.task?.cancel();
            state.renderRequest = undefined;
            wrapper.querySelectorAll("canvas").forEach(canvas => canvas.remove());
          }
        }
      }, { rootMargin: "650px 0px" });
      const renderNearby = () => {
        for (const wrapper of nearbyPages) this.renderPage(Number(wrapper.dataset.page), wrapper);
      };
      this.pdfResizeObserver = new ResizeObserver(renderNearby);
      window.addEventListener("resize", renderNearby, { signal: this.life.signal });
      const boxesByPage = new Map();
      for (const q of this.exam.questions) {
        for (const boxEntry of q.openResponse?.boxes ?? []) {
          const pg = boxEntry.page ?? q.page;
          if (!boxesByPage.has(pg)) boxesByPage.set(pg, []);
          boxesByPage.get(pg).push({ question: q, ...boxEntry });
        }
      }
      this.exam.pages.forEach(([width, height], index) => {
        const pageNumber = index + 1;
        const wrapper = make("div", "exam-pdf-page");
        wrapper.dataset.page = pageNumber;
        wrapper.setAttribute("role", "group");
        wrapper.setAttribute("aria-label", "PDF page " + pageNumber);
        const anchors = new Map();
        const hotspots = [];
        const inlineAnswers = [];
        const questions = this.exam.questions.filter(question => question.page === pageNumber);
        const bands = [];
        const boxes = boxesByPage.get(pageNumber) ?? [];
        const ends = questions.map((question, i) =>
          question.reviewSpace?.[2] ?? questions[i + 1]?.region[1] ?? height);
        // Keep the page whole if a cut would bisect a printed answer or written-response box.
        const canExpand = questions.length && questions.every((question, i) => {
          const start = ends[i - 1] ?? 0;
          const end = ends[i];
          return end > start && end <= height &&
            question.choices.every(({ marker }) => !marker || (marker[1] >= start && marker[3] <= end)) &&
            boxes.every(({ box }) => end <= box[1] || end >= box[3]);
        });
        const sheet = canExpand ? null : make("div", "exam-pdf-print");
        if (sheet) {
          sheet.style.aspectRatio = width + " / " + height;
          wrapper.append(sheet);
        }
        let start = 0;
        for (const [i, question] of questions.entries()) {
          const rect = make("div", "exam-question-anchor");
          const [, y0, , y1] = question.region;
          let print = sheet;
          let end = height;
          if (canExpand) {
            const [left, bottom] = question.reviewSpace ?? [width * .1, y1];
            end = ends[i];
            const band = make("div", "exam-pdf-band");
            print = make("div", "exam-pdf-print");
            print.style.aspectRatio = width + " / " + (end - start);
            // Vertical percentage margins scale with the width of the printed page.
            rect.style.marginTop = (y0 - start) / width * 100 + "%";
            rect.style.setProperty("--note-top", (bottom - y0) / width * 100 + "%");
            band.style.setProperty("--note-indent", left / width * 100 + "%");
            const overlayTop = Math.min(bottom, end - Math.min(width * .15, (end - start) / 2));
            band.style.setProperty("--feedback-top", Math.max(0, (overlayTop - start) / width * 100) + "%");
            band.append(print, rect);
            if (question.pdfAnswerRow) {
              const answers = make("div", "exam-inline-answers");
              answers.setAttribute("role", "group");
              answers.setAttribute("aria-label", "Answers for question " + question.n);
              answers.append(make("span", "", "Question " + question.n));
              const controls = make("div");
              answers.append(controls);
              inlineAnswers.push({ question, controls: this.renderChoices(controls, question, true) });
              band.append(answers);
            }
            wrapper.append(band);
            bands.push({ print, start, end, question });
          } else {
            rect.style.top = Math.max(0, y0 / height * 100) + "%";
            rect.style.height = (y1 - y0) / height * 100 + "%";
            sheet.append(rect);
          }
          const questionIndex = this.exam.questions.indexOf(question);
          const activate = button(questionLabel(question), () => this.setIndex(questionIndex), "exam-pdf-number");
          activate.dataset.questionIndex = questionIndex;
          activate.setAttribute("aria-label", "Work on question " + questionLabel(question));
          activate.id = "exam-work-" + question.n;
          const prompt = pdfText(question.prompt, "exam-prompt-" + question.n);
          const heading = make("h2", "exam-sr-only", "Question " + questionLabel(question));
          activate.setAttribute("aria-describedby", prompt.id);
          if (canExpand) {
            activate.style.top = (y0 - start) / (end - start) * 100 + "%";
            print.append(heading, activate);
          } else rect.append(heading, activate);
          print.append(prompt);
          anchors.set(question.n, rect);
          for (const { label, marker, target: bounds = marker, blocks } of question.choices) {
            if (!marker) continue;
            const [left, top, right, bottom] = bounds;
            const target = [left, Math.max(start, top), right, Math.min(end, bottom)];
            let outsideTouch = false;
            const select = button("", event => {
              if (outsideTouch && event.detail) return;
              this.setIndex(questionIndex);
              if (this.tool === "strike") this.strike(question, label);
              else this.choose(question, label);
            }, "exam-hotspot");
            select.title = "Question " + question.n + ", choice " + label;
            select.dataset.questionIndex = questionIndex;
            select.setAttribute("aria-label", "Select " + label + " on PDF for question " + question.n);
            // The whole answer is clickable, but only the letter gets marked.
            positionPdfBox(select, target, [0, start, width, end]);
            const letter = make("span", "exam-pdf-marker");
            positionPdfBox(letter, marker, target);
            const answer = pdfText(blocks, "exam-answer-" + question.n + "-" + label);
            select.append(letter, answer);
            const status = describeChoice(select, question, label, answer);
            // Mobile browsers can snap taps on nearby prompt text to a button.
            select.addEventListener("pointerdown", event => {
              outsideTouch = event.pointerType === "touch" &&
                document.elementFromPoint(event.clientX, event.clientY) !== select;
            });
            select.addEventListener("contextmenu", event => {
              event.preventDefault();
              if (outsideTouch && event.pointerType === "touch") return;
              this.setIndex(questionIndex);
              this.strike(question, label);
            });
            hotspots.push({ question, label, marker, target, select, wrapper: select, status });
            print.append(select);
          }
          if (question.written?.length) print.append(pdfText(question.written, "exam-written-" + question.n));
          if (question.openResponse && !question.openResponse.boxes?.length) {
            const panel = this.responsePanel(question);
            panel.dataset.questionIndex = questionIndex;
            if (panel.hasChildNodes()) rect.append(panel);
          }
          if (canExpand) start = end;
        }
        if (canExpand && start < height) {
          const footer = make("div", "exam-pdf-print");
          footer.style.aspectRatio = width + " / " + (height - start);
          wrapper.append(footer);
          bands.push({ print: footer, start, end: height });
        }
        for (const entry of boxes) {
            const strip = bands.find(({ start, end }) => entry.box[1] >= start && entry.box[3] <= end);
            const qIndex = this.exam.questions.indexOf(entry.question);
            const overlay = make("section", "exam-pdf-box-overlay");
            overlay.dataset.questionIndex = qIndex;
            const partText = entry.part ? " (" + entry.part + ")" : "";
            overlay.setAttribute("aria-label", "Answer overlay for question " + questionLabel(entry.question) + partText);
            positionPdfBox(overlay, entry.box, [0, strip?.start ?? 0, width, strip?.end ?? height]);
            const bar = make("div", "exam-pdf-box-bar");
            bar.append(
              this.pdfReviewButton("Answer", entry.question, entry.answer ?? [], "exam-button exam-pdf-box-btn", partText, false),
              this.pdfReviewButton("Solution", entry.question, entry.solution ?? [], "exam-button exam-pdf-box-btn", partText)
            );
            overlay.append(bar);
            (strip?.print ?? sheet).append(overlay);
        }
        const page = { anchors, hotspots, inlineAnswers, wrapper, sheet, bands, width, height, questions };
        page.drawingSurfaces = this.makeDrawingSurfaces(page);
        this.pages.set(pageNumber, page);
        this.paintDrawing(page, this.drawings[pageNumber] ?? []);
        this.refreshInk(pageNumber);
        this.content.append(wrapper);
        this.observer.observe(wrapper);
      });
      this.scrapActions = make("div", "exam-scrap-actions");
      this.scrapActions.append(button("Add scrap page", () => this.addScrapPage(this.exam.pages.length), "exam-button"));
      this.content.append(this.scrapActions);
      this.scrapPages.forEach((afterPage, i) => this.insertScrapPage(i + 1, afterPage));
      if (this.openResponses.size) this.watchWideBlocks();
      this.bindDrawing();
      // The paper changes width on zoom even when the reading column stays fixed.
      if (this.content.firstElementChild) this.pdfResizeObserver.observe(this.content.firstElementChild);
    }

    viewedPdfPage() {
      const top = Math.max(0, this.toolbar.getBoundingClientRect().bottom,
        this.mobile.matches ? this.sidebar.getBoundingClientRect().bottom : 0);
      const center = (top + window.innerHeight) / 2;
      let closest = this.question?.page ?? 1;
      let distance = Infinity;
      for (const [number, page] of this.pages) {
        const { top, bottom } = page.wrapper.getBoundingClientRect();
        const gap = Math.max(top - center, center - bottom, 0);
        if (gap < distance) {
          closest = page.afterPage ?? number;
          distance = gap;
        }
      }
      return closest;
    }

    addScrapPage(afterPage) {
      this.scrapPages.push(afterPage);
      this.saveAttempt(this.scrapPagesKey, this.scrapPages);
      const wrapper = this.insertScrapPage(this.scrapPages.length, afterPage);
      if (this.mobile.matches && this.toolsOpen) this.setToolsOpen(false);
      this.tool = "draw";
      this.refresh();
      wrapper.focus({ preventScroll: true });
      wrapper.scrollIntoView({ block: "start", inline: "nearest", behavior: "instant" });
    }

    insertScrapPage(index, afterPage) {
      const number = this.exam.pages.length + index;
      const [width, height] = this.exam.pages.at(-1) ?? [612, 792];
      const wrapper = make("div", "exam-pdf-page exam-scrap-page");
      wrapper.dataset.page = number;
      wrapper.tabIndex = -1;
      wrapper.setAttribute("role", "group");
      const label = "Scrap page " + index;
      wrapper.setAttribute("aria-label", label);
      wrapper.style.aspectRatio = width + " / " + height;
      wrapper.append(make("div", "exam-scrap-label", label));
      const page = { anchors: new Map(), hotspots: [], wrapper, bands: [], width, height, questions: [], scrap: true, afterPage };
      page.drawingSurfaces = this.makeDrawingSurfaces(page);
      this.pages.set(number, page);
      this.paintDrawing(page, this.drawings[number] ?? []);
      const previous = this.scrapPages.slice(0, index - 1).lastIndexOf(afterPage);
      const anchor = previous === -1 ? afterPage : this.exam.pages.length + previous + 1;
      this.pages.get(anchor).wrapper.after(wrapper);
      return wrapper;
    }

    placePdfCanvas(page, canvas) {
      const { wrapper, height, bands } = page;
      wrapper.querySelectorAll("canvas, .exam-pdf-fallback").forEach(el => el.remove());
      if (!bands.length) {
        (page.sheet ?? wrapper).prepend(canvas);
        return;
      }
      // Copy each strip once at native resolution. The grid can now expand only
      // the whitespace beneath a question without scaling or covering the PDF.
      for (const { print, start, end } of bands) {
        const top = Math.round(start / height * canvas.height);
        const strip = make("canvas", "exam-pdf-surface");
        strip.width = canvas.width;
        strip.height = Math.round(end / height * canvas.height) - top;
        strip.getContext("2d").drawImage(canvas, 0, -top);
        print.prepend(strip);
      }
    }

    async renderPage(number, wrapper) {
      if (this.life.signal.aborted || !wrapper.clientWidth) return;
      const state = this.pages.get(number);
      const pixelWidth = Math.ceil(wrapper.clientWidth * Math.max(devicePixelRatio, 1));
      if (state.renderRequest?.pixelWidth === pixelWidth) return;
      state.renderRequest?.task?.cancel();
      const request = { pixelWidth };
      state.renderRequest = request;
      const isCurrent = () => !this.life.signal.aborted && state.renderRequest === request;
      try {
        const page = await this.page(number);
        if (!isCurrent()) return;
        const canvas = make("canvas", "exam-pdf-surface");
        const { width, height } = page.getViewport({ scale: 1 });
        const scale = pdfScale(width, height, pixelWidth);
        const viewport = page.getViewport({ scale });
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        request.task = page.render({ canvas, viewport });
        await request.task.promise;
        if (isCurrent()) this.placePdfCanvas(state, canvas);
      } catch (error) {
        if (!isCurrent()) return;
        console.error(error);
        if (!wrapper.querySelector("canvas, .exam-pdf-fallback")) {
          wrapper.prepend(link("Open page " + number + " in the original PDF",
            this.exam.pdf + "#page=" + number, "exam-pdf-fallback"));
        }
      } finally {
        request.task = undefined;
      }
    }

    enableDetectedPen() {
      if (!stylusDetected || this.penOnly || this.penOnlyPreference !== null) return false;
      this.penOnly = true;
      this.live.textContent = "Stylus detected. Pen only is on.";
      return true;
    }

    makeDrawingTools() {
      const group = make("div", "exam-drawing-tools");
      group.setAttribute("role", "group");
      group.setAttribute("aria-label", this.mode === "pdf" ? "PDF drawing tools" : "Question drawing tools");
      const control = (label, action, description) => {
        let lastTap = -Infinity;
        const toggle = button(label, event => {
          if (event.detail && event.pointerType !== "mouse" && event.pointerType !== "pen" &&
              event.timeStamp - lastTap < 750) return;
          action();
        }, "exam-button");
        toggle.title = description;
        let tap;
        toggle.addEventListener("touchstart", event => {
          tap = event.changedTouches[0];
        }, { passive: true });
        toggle.addEventListener("touchend", event => {
          const touch = Array.from(event.changedTouches).find(item => item.identifier === tap?.identifier);
          if (!touch) return;
          const distance = Math.hypot(touch.clientX - tap.clientX, touch.clientY - tap.clientY);
          tap = null;
          if (distance > 16 || !toggle.contains(document.elementFromPoint(touch.clientX, touch.clientY))) return;
          // Tablets can suppress the compatibility click after a stylus stroke.
          event.preventDefault();
          lastTap = event.timeStamp;
          action();
        }, { passive: false });
        toggle.addEventListener("touchcancel", () => { tap = null; });
        return toggle;
      };
      this.drawButton = control("Draw", () => {
        this.cancelDrawing?.();
        showSettings(false);
        if (this.tool !== "draw") this.enableDetectedPen();
        this.toggleTool("draw");
      }, "Turn drawing on or off");
      this.eraseButton = control("Erase", () => this.toggleTool("erase"), "Erase a drawn stroke");
      this.lassoButton = control("Lasso", () => this.toggleTool("lasso"), "Loop around ink to select it, then drag to move it");
      this.deleteLassoButton = control("Delete ink", () => this.deleteLassoSelection(), "Delete selected ink");
      this.deleteLassoButton.classList.add("exam-lasso-delete");
      this.deleteLassoButton.hidden = true;
      const lassoControls = make("div", "exam-lasso-controls");
      lassoControls.append(this.lassoButton, this.deleteLassoButton);
      const historyButton = (symbol, label, redo) => {
        const historyControl = control("", () => this.stepDrawingHistory(redo), label + " drawing change");
        historyControl.classList.add("exam-drawing-history-button");
        historyControl.setAttribute("aria-label", label);
        const icon = make("span", "", symbol);
        icon.setAttribute("aria-hidden", "true");
        historyControl.append(icon);
        return historyControl;
      };
      this.undoDrawingButton = historyButton("↶", "Undo", false);
      this.redoDrawingButton = historyButton("↷", "Redo", true);
      this.updateDrawingHistoryControls();
      const palmRejection = control("Pen only", () => {
        this.penOnly = !this.penOnly;
        this.penOnlyPreference = this.penOnly;
        save("penOnly", this.penOnlyPreference);
        this.refresh();
        this.live.textContent = this.penOnly ? "Pen only on. The stylus writes and touch scrolls or selects."
          : "Palm rejection off.";
      }, "Draw automatically with a stylus. Use touch to scroll or select answers.");
      palmRejection.setAttribute("aria-label", "Pen only (palm rejection)");
      this.palmRejectionButton = palmRejection;
      pressed(palmRejection, this.penOnly);
      const detectStylus = event => {
        if (event.pointerType !== "pen") return;
        stylusDetected = true;
        if (this.tool === "draw" && this.content.contains(event.target) && this.enableDetectedPen()) this.refresh();
      };
      for (const type of ["pointerover", "pointerdown"]) {
        document.addEventListener(type, detectStylus, { capture: true, signal: this.life.signal });
      }
      const drawControls = make("div", "exam-draw-controls");
      const settings = make("div", "exam-pen-settings");
      settings.id = "exam-pen-settings";
      settings.hidden = true;
      const showSettings = open => {
        settings.hidden = !open;
        sizeButton.setAttribute("aria-expanded", String(open));
      };
      const sizeButton = control("", () => showSettings(settings.hidden), "Pen settings");
      sizeButton.setAttribute("aria-controls", settings.id);
      sizeButton.setAttribute("aria-expanded", "false");
      const dot = make("span", "exam-pen-dot");
      dot.setAttribute("aria-hidden", "true");
      const caret = make("span", "exam-pen-caret");
      caret.setAttribute("aria-hidden", "true");
      sizeButton.append(dot, caret);
      const updateDot = () => {
        const colorName = this.penColor === "graphite" ? "Graphite" : penColors[this.penColor] ?? this.penColor;
        sizeButton.setAttribute("aria-label", "Pen settings, " + this.penSize + ", " + colorName);
        dot.style.setProperty("--pen-dot", (4 + penSizes[this.penSize]) + "px");
        paintPenColor(dot, this.penColor);
      };
      updateDot();
      const penOptions = (label, key, names, decorate) => {
        const field = make("div");
        const choices = make("div", "exam-pen-options");
        choices.setAttribute("role", "group");
        choices.setAttribute("aria-label", label);
        for (const [value, name] of names) {
          const choice = control("", () => {
            this[key] = value;
            save(key, value);
            for (const item of choices.children) pressed(item, item === choice);
            updateDot();
          }, name);
          choice.setAttribute("aria-label", name);
          pressed(choice, this[key] === value);
          const preview = make("span", "exam-pen-dot");
          preview.setAttribute("aria-hidden", "true");
          decorate(preview, value);
          choice.append(preview);
          choices.append(choice);
        }
        field.append(make("div", "", label), choices);
        return field;
      };
      const sizes = penOptions("Pen thickness", "penSize", Object.keys(penSizes).map(name => [name, name]), (preview, name) => {
        preview.style.setProperty("--pen-dot", (2 + penSizes[name] * 3) + "px");
        preview.style.setProperty("--exam-pen-color", "var(--text)");
      });
      const colors = penOptions("Pen color", "penColor", Object.entries(penColors), (preview, color) => {
        preview.className = "exam-pen-swatch";
        paintPenColor(preview, color);
      });
      const scribble = make("label", "exam-scribble-toggle", "Scribble to erase");
      scribble.title = "Scribble over a stroke, then hold the pen still for 0.3 seconds.";
      const check = make("input");
      check.type = "checkbox";
      check.checked = this.scribbleErase;
      check.addEventListener("change", () => {
        this.scribbleErase = check.checked;
        save("scribbleErase", check.checked);
      });
      scribble.prepend(check);
      const smoothing = make("div", "exam-motion-smoothing");
      smoothing.title = "Set how much to smooth new strokes on screen and in PDF exports.";
      const smoothLabel = make("label", "", "Motion smoothing");
      const strength = make("input");
      strength.type = "range";
      strength.id = "exam-motion-strength";
      strength.min = "0";
      strength.max = "100";
      strength.value = String(this.motionSmoothing);
      smoothLabel.htmlFor = strength.id;
      const value = make("span");
      const updateSmoothingLabel = () => {
        value.textContent = this.motionSmoothing ? this.motionSmoothing + "%" : "Off";
        strength.setAttribute("aria-valuetext", value.textContent);
      };
      updateSmoothingLabel();
      strength.addEventListener("input", () => {
        this.motionSmoothing = strength.valueAsNumber;
        updateSmoothingLabel();
      });
      strength.addEventListener("change", () => save("motionSmoothing", this.motionSmoothing));
      smoothing.append(smoothLabel, value, strength);
      settings.append(sizes, colors, palmRejection, scribble, smoothing);
      drawControls.append(this.drawButton, sizeButton, settings);
      const dismissOutside = event => {
        if (!settings.hidden && !drawControls.contains(event.target)) showSettings(false);
      };
      for (const type of ["pointerdown", "click"]) {
        document.addEventListener(type, dismissOutside, { capture: true, signal: this.life.signal });
      }
      document.addEventListener("keydown", event => {
        if (event.key !== "Escape" || settings.hidden) return;
        event.preventDefault();
        showSettings(false);
        sizeButton.focus({ preventScroll: true });
      }, { signal: this.life.signal });
      group.append(drawControls, this.eraseButton, lassoControls, this.undoDrawingButton, this.redoDrawingButton);
      return group;
    }

    makeDrawingSurfaces(page) {
      const sections = page.bands.length ? page.bands : [{ print: page.sheet ?? page.wrapper, start: 0, end: page.height }];
      return sections.map(({ print, start, end }) => {
        const surface = make("div", "exam-drawing-surface");
        surface.setAttribute("aria-hidden", "true");
        const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        svg.setAttribute("viewBox", [0, start, page.width, end - start].join(" "));
        if (page.question) svg.setAttribute("preserveAspectRatio", "none");
        surface.append(svg);
        print.append(surface);
        return { surface, svg, start, end };
      });
    }

    paintDrawing(page, strokes) {
      const selection = this.lassoSelection?.page === page ? this.lassoSelection : null;
      for (const { svg } of page.drawingSurfaces) {
        svg.replaceChildren(...strokes.map((stroke, index) => {
          const path = this.drawingPath(stroke);
          if (selection?.indices.has(index)) path.classList.add("exam-lasso-selected");
          return path;
        }));
        if (selection) {
          const { left, top, right, bottom } = selection.bounds;
          const outline = document.createElementNS(svg.namespaceURI, "rect");
          outline.setAttribute("class", "exam-lasso-boundary");
          outline.setAttribute("x", left - 4);
          outline.setAttribute("y", top - 4);
          outline.setAttribute("width", right - left + 8);
          outline.setAttribute("height", bottom - top + 8);
          svg.append(outline);
        }
      }
    }

    setLassoSelection(selection) {
      const previous = this.lassoSelection;
      if (!previous && !selection) return;
      this.lassoSelection = selection;
      this.deleteLassoButton.hidden = !selection;
      if (previous && previous.page !== selection?.page) {
        this.paintDrawing(previous.page, this.drawings[previous.number] ?? []);
      }
      if (selection) this.paintDrawing(selection.page, this.drawings[selection.number] ?? []);
    }

    deleteLassoSelection() {
      const selection = this.lassoSelection;
      if (!selection) return;
      const { number, page, indices } = selection;
      const kept = this.drawings[number].filter((_, index) => !indices.has(index));
      this.setLassoSelection(null);
      this.commitDrawing(number, kept);
      this.paintDrawing(page, kept);
      this.updateDrawingHistoryControls();
      this.lassoButton.focus({ preventScroll: true });
      this.live.textContent = "Selected ink deleted.";
    }

    beginLasso(gesture, point) {
      const selection = this.lassoSelection;
      if (selection?.page === gesture.page) {
        const { left, right, top, bottom } = selection.bounds;
        const [x, y] = point;
        const margin = 8 / gesture.pixelsPerPoint;
        if (x >= left - margin && x <= right + margin && y >= top - margin && y <= bottom + margin) {
          const elements = gesture.page.drawingSurfaces.flatMap(({ svg }) =>
            [...svg.querySelectorAll(".exam-lasso-selected, .exam-lasso-boundary")]);
          gesture.lassoMove = { selection, start: point, elements, dx: 0, dy: 0 };
          return;
        }
      }
      this.setLassoSelection(null);
      gesture.points.push(point);
      gesture.paths = gesture.page.drawingSurfaces.map(({ svg }) => {
        const path = this.path([point, point]);
        path.setAttribute("class", "exam-lasso-trace");
        return svg.appendChild(path);
      });
    }

    updateLasso(gesture, point) {
      const move = gesture.lassoMove;
      if (!move) {
        gesture.points.push(point);
        return;
      }
      const { left, right, top, bottom } = move.selection.bounds;
      const { width, height } = gesture.page;
      move.dx = Math.max(-left, Math.min(width - right, point[0] - move.start[0]));
      move.dy = Math.max(-top, Math.min(height - bottom, point[1] - move.start[1]));
      for (const element of move.elements) element.setAttribute("transform", "translate(" + move.dx + " " + move.dy + ")");
    }

    finishLasso(gesture) {
      const { number, page, points, strokes, pixelsPerPoint, lassoMove } = gesture;
      if (lassoMove) {
        const { selection, dx, dy } = lassoMove;
        const { bounds, indices } = selection;
        if (Math.hypot(dx, dy) * pixelsPerPoint < 2) {
          this.paintDrawing(page, strokes);
          return;
        }
        const moved = strokes.map((stroke, index) => indices.has(index)
          ? { width: stroke.width, color: stroke.color, smoothing: stroke.smoothing, paperAspect: stroke.paperAspect,
            points: (stroke.points ?? stroke).map(([x, y]) => [x + dx, y + dy]) }
          : stroke);
        this.commitDrawing(number, moved);
        this.setLassoSelection({ number, page, indices,
          bounds: { left: bounds.left + dx, right: bounds.right + dx, top: bounds.top + dy, bottom: bounds.bottom + dy } });
        this.live.textContent = "Selected ink moved.";
        return;
      }
      const bounds = inkBounds(points);
      const largeEnough = points.length >= 3 &&
        Math.min(bounds.right - bounds.left, bounds.bottom - bounds.top) * pixelsPerPoint >= 6;
      const indices = new Set();
      if (largeEnough) {
        strokes.forEach((stroke, i) => { if (lassoTouchesStroke(stroke, points, bounds)) indices.add(i); });
      }
      if (!indices.size) {
        this.paintDrawing(page, strokes);
        if (largeEnough) this.live.textContent = "No ink selected.";
        return;
      }
      const selectedPoints = [...indices].flatMap(i => strokes[i].points ?? strokes[i]);
      this.setLassoSelection({ number, page, indices, bounds: inkBounds(selectedPoints) });
      this.live.textContent = "Ink selected. Drag to move it or use Delete ink.";
    }

    displayedInkPoints(stroke) {
      return smoothInkPoints(stroke.points ?? stroke, stroke.smoothing ?? this.legacyMotionSmoothing);
    }

    drawingPath(stroke) {
      const displayed = this.displayedInkPoints(stroke);
      const path = this.path(displayed.length === 1 ? [displayed[0], displayed[0]] : displayed);
      path.setAttribute("stroke-width", stroke.width ?? legacyPenWidth);
      paintPenColor(path, stroke.color ?? "default");
      return path;
    }

    savePageDrawing(number, strokes) {
      if (strokes.length) this.drawings[number] = strokes;
      else delete this.drawings[number];
      this.saveAttempt(this.drawingsKey, this.drawings);
      this.syncPageFeedback(this.pages.get(number));
    }

    commitDrawing(number, strokes, added = false) {
      const previous = this.drawings[number] ?? [];
      if (previous === strokes || (!previous.length && !strokes.length)) return;
      // Keep just the new stroke for additions. Erases need both versions of the page.
      this.drawingHistory.push(added ? { number, stroke: strokes.at(-1) } : { number, previous, next: strokes });
      this.drawingRedo.length = 0;
      this.savePageDrawing(number, strokes);
    }

    updateDrawingHistoryControls(busy = false) {
      if (!this.undoDrawingButton) return;
      this.undoDrawingButton.disabled = busy || !this.drawingHistory.length;
      this.redoDrawingButton.disabled = busy || !this.drawingRedo.length;
    }

    stepDrawingHistory(redo) {
      const from = redo ? this.drawingRedo : this.drawingHistory;
      const to = redo ? this.drawingHistory : this.drawingRedo;
      const edit = from.pop();
      if (!edit) return;
      this.setLassoSelection(null);
      const { number, stroke, previous, next } = edit;
      const current = this.drawings[number] ?? [];
      let strokes = redo ? next : previous;
      if (stroke) strokes = redo ? [...current, stroke] : current.slice(0, -1);
      this.savePageDrawing(number, strokes);
      this.paintDrawing(this.questionInkPage ?? this.pages.get(number), strokes);
      to.push(edit);
      this.updateDrawingHistoryControls();
      this.live.textContent = redo ? "Drawing change redone." : "Drawing change undone.";
    }

    bindDrawing() {
      let gesture;
      let holdTimer;
      let previousSlash;
      let previewFrame = 0;
      const scheduleDrawingHold = () => {
        const current = gesture;
        if (current.tool !== "draw" || current.straightened) return;
        const point = current.points.at(-1);
        const previous = current.holdPoint;
        if (previous && Math.hypot(point[0] - previous[0], point[1] - previous[1]) * current.pixelsPerPoint < 2) return;
        current.holdPoint = point;
        clearTimeout(holdTimer);
        if (current.points.length < 3) return;
        holdTimer = setTimeout(() => {
          if (gesture !== current || this.tool !== "draw") return;
          const { number, page, points, pixelsPerPoint, strokes } = current;
          if (isRoughlyStraight(points, pixelsPerPoint)) {
            current.points = [points[0], snapLineEndpoint(points[0], points.at(-1))];
            current.straightened = true;
            updatePreview();
            return;
          }
          if (!this.scribbleErase || !strokes.length) return;
          if (this.drawings[number] !== strokes) return;
          if (!this.submitted && circledChoice(page, points, pixelsPerPoint)) return;
          const sweeps = scribbleSweeps(points, pixelsPerPoint);
          if (!sweeps.length) return;
          // Wide passes erase the ink between their paths as well as ink they touch.
          const wide = sweeps.some(sweep => {
            const [startX, startY] = sweep[0];
            const [endX, endY] = sweep.at(-1);
            return Math.hypot(endX - startX, endY - startY) * pixelsPerPoint >= 76;
          });
          const regions = wide ? scribbleFillRegions(sweeps) : [];
          const requiredHits = wide ? 1 : 2;
          const kept = strokes.filter(stroke =>
            !strokeInsideScribble(stroke, regions, pixelsPerPoint) &&
            !scribbleHits(stroke, sweeps, pixelsPerPoint, requiredHits));
          const erased = strokes.length - kept.length;
          if (!erased) return;
          current.scribbleErased = true;
          this.commitDrawing(number, kept);
          this.paintDrawing(page, kept);
          this.live.textContent = "Scribble erased " + erased + (erased === 1 ? " stroke." : " strokes.");
        }, drawingHoldMs);
      };
      this.life.signal.addEventListener("abort", () => {
        clearTimeout(holdTimer);
        cancelAnimationFrame(previewFrame);
      }, { once: true });
      this.cancelDrawing = () => {
        if (!gesture) return;
        const { number, page } = gesture;
        gesture = null;
        previousSlash = null;
        clearTimeout(holdTimer);
        cancelAnimationFrame(previewFrame);
        previewFrame = 0;
        this.deleteLassoButton.disabled = false;
        this.paintDrawing(page, this.drawings[number] ?? []);
        this.updateDrawingHistoryControls();
      };
      const pointOnPage = (event, page) => {
        let nearest;
        let distance = Infinity;
        for (const section of page.drawingSurfaces) {
          const box = section.surface.getBoundingClientRect();
          const gap = Math.max(box.top - event.clientY, event.clientY - box.bottom, 0);
          if (gap < distance) {
            nearest = { section, box };
            distance = gap;
          }
        }
        const { section, box } = nearest;
        const scale = page.width / box.width;
        const verticalScale = page.question ? page.height / box.height : scale;
        const x = Math.max(0, Math.min(page.width, (event.clientX - box.left) * scale));
        const y = Math.max(section.start, Math.min(section.end, section.start + (event.clientY - box.top) * verticalScale));
        return { point: [x, y].map(value => Math.round(value * 10) / 10), radius: 10 * scale };
      };
      const apply = event => {
        const { page, tool, strokes, points } = gesture;
        const { point, radius } = pointOnPage(event, page);
        if (tool === "lasso") {
          this.updateLasso(gesture, point);
        } else if (gesture.straightened) {
          points[1] = snapLineEndpoint(points[0], point);
        } else if (tool === "draw") {
          const previous = points.at(-1);
          if (previous && Math.hypot(previous[0] - point[0], previous[1] - point[1]) < .7) return;
          points.push(point);
        } else {
          const kept = strokes.filter(stroke => !strokeTouches(stroke.points ?? stroke, point, radius));
          if (kept.length === strokes.length) return;
          gesture.strokes = kept;
          this.paintDrawing(page, kept);
        }
      };
      const penControls = this.mode === "pdf"
        ? ".exam-response, .exam-pdf-explanation, .exam-pdf-feedback, .exam-pdf-box-bar, .exam-inline-answers, a"
        : "button:not(.exam-answer), summary, a, input, textarea, select";
      const drawingActive = () => ["draw", "erase", "lasso"].includes(this.tool);
      this.content.addEventListener("pointerdown", event => {
        if (gesture || !event.isPrimary || event.button !== 0 || !drawingActive()) return;
        const autoPen = this.penOnly && event.pointerType === "pen";
        let surface;
        if (autoPen) {
          if (event.target.closest(penControls)) return;
          const paper = event.target.closest(".exam-question-paper, .exam-pdf-print, .exam-pdf-page");
          surface = paper?.querySelector(":scope > .exam-drawing-surface");
        } else if (!this.penOnly) {
          surface = event.target.closest(".exam-drawing-surface");
        }
        if (!surface) return;
        if (autoPen) event.preventDefault();
        const number = this.mode === "pdf" ? Number(surface.closest(".exam-pdf-page").dataset.page) : this.questionKeys[this.question.n];
        const page = this.questionInkPage ?? this.pages.get(number);
        if (page.question) {
          const paper = surface.getBoundingClientRect();
          const bounds = ({ left, top, right, bottom }) => [
            (left - paper.left) * page.width / paper.width, (top - paper.top) * page.height / paper.height,
            (right - paper.left) * page.width / paper.width, (bottom - paper.top) * page.height / paper.height
          ];
          page.hotspots = this.choiceControls.map(({ label, select }) => {
            const marker = bounds(select.querySelector(".exam-letter").getBoundingClientRect());
            const content = select.querySelector(".exam-answer-content");
            const rects = [...content.querySelectorAll("img, canvas, .katex")].map(el => el.getBoundingClientRect());
            const text = document.createTreeWalker(content, NodeFilter.SHOW_TEXT);
            const range = document.createRange();
            for (let node = text.nextNode(); node; node = text.nextNode()) {
              if (!node.textContent.trim() || node.parentElement.closest(".katex")) continue;
              range.selectNodeContents(node);
              rects.push(...range.getClientRects());
            }
            const targets = rects.filter(rect => rect.width && rect.height).map(bounds);
            return { question: page.question, label, marker, target: targets[0] ?? marker, tapTargets: targets,
              clickTarget: bounds(select.getBoundingClientRect()) };
          });
        }
        surface.setPointerCapture(event.pointerId);
        this.updateDrawingHistoryControls(true);
        this.deleteLassoButton.disabled = true;
        const tool = ["erase", "lasso"].includes(this.tool) ? this.tool : "draw";
        gesture = { id: event.pointerId, number, page, tool, autoPen, started: performance.now(),
          choiceTap: (event.pointerType === "pen" || page.question) && tool === "draw" && page.hotspots.length
            ? { x: event.clientX, y: event.clientY, type: event.pointerType } : null,
          strokes: this.drawings[number] ?? [], points: [], paths: [],
          width: penSizes[this.penSize] ?? penSizes.Medium,
          color: this.penColor,
          smoothing: this.motionSmoothing,
          pixelsPerPoint: surface.getBoundingClientRect().width / page.width };
        if (tool === "lasso") {
          this.beginLasso(gesture, pointOnPage(event, page).point);
          return;
        }
        apply(event);
        if (tool !== "erase") {
          const point = gesture.points[0];
          gesture.paths = page.drawingSurfaces.map(({ svg }) =>
            svg.appendChild(this.drawingPath({ points: [point], width: gesture.width, color: gesture.color })));
        }
      });
      // Keep ordinary finger gestures native. Cancel scrolling from touches
      // reported as a stylus or while a stylus is already writing.
      const ignorePalm = event => {
        const stylusOnPaper = drawingActive() && !event.target.closest(penControls) &&
          Array.from(event.changedTouches).some(touch => touch.touchType === "stylus");
        if (this.penOnly && event.cancelable && (gesture?.autoPen || stylusOnPaper)) {
          event.preventDefault();
        }
      };
      this.content.addEventListener("touchstart", ignorePalm, { passive: false });
      this.content.addEventListener("touchmove", ignorePalm, { passive: false });
      const updatePreview = () => {
        if (gesture.paths.length && gesture.points.length > 1) {
          const points = this.displayedInkPoints(gesture);
          const coordinates = points.map(pair => pair.join(",")).join(" ");
          for (const path of gesture.paths) path.setAttribute("points", coordinates);
        }
      };
      const checkTapMovement = event => {
        const tap = gesture.choiceTap;
        if (tap && Math.hypot(event.clientX - tap.x, event.clientY - tap.y) > 5) gesture.choiceTap = null;
      };
      this.content.addEventListener("pointermove", event => {
        if (gesture?.id !== event.pointerId || gesture.scribbleErased) return;
        const samples = event.getCoalescedEvents?.();
        for (const sample of samples?.length ? samples : [event]) {
          checkTapMovement(sample);
          apply(sample);
        }
        if (!gesture.smoothing) updatePreview();
        else if (!previewFrame) {
          previewFrame = requestAnimationFrame(() => {
            previewFrame = 0;
            if (gesture) updatePreview();
          });
        }
        scheduleDrawingHold();
      });
      const finish = event => {
        if (gesture?.id !== event.pointerId) return;
        const preceding = previousSlash;
        previousSlash = null;
        clearTimeout(holdTimer);
        cancelAnimationFrame(previewFrame);
        previewFrame = 0;
        this.deleteLassoButton.disabled = false;
        if (gesture.scribbleErased) {
          gesture = null;
          this.updateDrawingHistoryControls();
          return;
        }
        if (event.type === "pointerup") {
          checkTapMovement(event);
          apply(event);
          updatePreview();
        }
        const finished = gesture;
        const { number, page, tool, points, strokes, width, color, smoothing, pixelsPerPoint } = finished;
        gesture = null;
        this.updateDrawingHistoryControls();
        if (event.type !== "pointerup" || (tool === "lasso" && this.tool !== "lasso")) {
          this.paintDrawing(page, this.drawings[number] ?? []);
          return;
        }
        if (tool === "lasso") {
          this.finishLasso(finished);
          this.updateDrawingHistoryControls();
          return;
        }
        if (finished.choiceTap && performance.now() - finished.started <= 400) {
          const mouse = finished.choiceTap.type === "mouse";
          const [x, y] = points[0];
          const inside = ([left, top, right, bottom]) => x >= left && x <= right && y >= top && y <= bottom;
          const hits = page.hotspots.filter(({ marker, target, tapTargets = [target], clickTarget }) =>
            mouse && clickTarget ? inside(clickTarget) : inside(marker) || tapTargets.some(inside));
          if (hits.length === 1) {
            const { question, label } = hits[0];
            this.paintDrawing(page, strokes);
            if (!this.submitted && !this.answerRevealed(question.n)) {
              this.setIndex(this.exam.questions.indexOf(question));
              if (mouse || this.progressFor(question.n).answer !== label) this.choose(question, label);
            }
            return;
          }
        }
        const canMark = tool === "draw" && !this.submitted;
        const circle = canMark && circledChoice(page, points, pixelsPerPoint);
        const circled = circle && !this.answerRevealed(circle.question.n) && circle;
        const slash = canMark && !circled ? answerSlash(page, points, pixelsPerPoint) : null;
        const crossing = slash && preceding?.page === page &&
          finished.started - preceding.finished <= 3000 && strokes.at(-1) === preceding.ink &&
          this.drawingHistory.at(-1)?.stroke === preceding.ink &&
          crossedAnswer(page, preceding, slash, pixelsPerPoint);
        const crossed = crossing && !this.answerRevealed(crossing.question.n) && crossing;
        const choice = circled || crossed;
        if (choice) {
          const kept = crossed ? strokes.slice(0, -1) : strokes;
          if (crossed) {
            this.drawingHistory.pop();
            this.savePageDrawing(number, kept);
            this.updateDrawingHistoryControls();
          }
          this.paintDrawing(page, kept);
          this.setIndex(this.exam.questions.indexOf(choice.question));
          const record = this.progressFor(choice.question.n);
          if (circled) {
            if (record.answer !== choice.label) this.choose(choice.question, choice.label);
          } else if (!record.strikes?.includes(choice.label)) this.strike(choice.question, choice.label);
          this.live.textContent = "Question " + choice.question.n + ", " + choice.label +
            (circled ? " selected." : " crossed out.");
          return;
        }
        if (tool === "erase") this.commitDrawing(number, strokes);
        else {
          const ink = { points, width, color, smoothing };
          if (page.question) {
            const paper = page.wrapper.getBoundingClientRect();
            if (paper.height) ink.paperAspect = paper.width / paper.height;
          }
          this.commitDrawing(number, [...strokes, ink], true);
          if (slash) previousSlash = { ...slash, page, ink, finished: performance.now() };
        }
        this.updateDrawingHistoryControls();
      };
      for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
        this.content.addEventListener(type, finish);
      }
      document.addEventListener("keydown", event => {
        if (event.key !== "Escape" || event.defaultPrevented || this.tool !== "lasso" ||
            root.querySelector("dialog[open]") || event.target.closest?.("input, textarea, select")) return;
        event.preventDefault();
        if (this.lassoSelection) this.setLassoSelection(null);
        else this.toggleTool("lasso");
      }, { signal: this.life.signal });
    }

    path(points) {
      const path = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
      path.setAttribute("points", points.map(pair => pair.join(",")).join(" "));
      return path;
    }

    refreshInk(pageNumber) {
      const page = this.pages.get(pageNumber);
      const { wrapper, questions, bands, width, height } = page;
      wrapper.querySelectorAll(".exam-ink").forEach(el => el.remove());
      const paths = questions.flatMap(question =>
        (this.progressFor(question.n).ink ?? []).map(stroke => this.path(this.displayedInkPoints(stroke))));
      const sections = bands.length ? bands : [{ print: page.sheet ?? wrapper, start: 0, end: height }];
      for (const { print, start, end } of paths.length ? sections : []) {
        const ink = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        ink.setAttribute("class", "exam-ink");
        ink.setAttribute("viewBox", [0, start, width, end - start].join(" "));
        ink.setAttribute("aria-hidden", "true");
        ink.append(...paths.map(path => path.cloneNode()));
        print.append(ink);
      }
      this.syncPageFeedback(page);
    }

  }

  function close() {
    routeVersion++;
    active?.close();
    active = undefined;
    delete document.documentElement.dataset.examTheme;
    root.replaceChildren();
  }

  async function open(path, previewTour = false) {
    close();
    const version = routeVersion;
    document.documentElement.dataset.examTheme = visibleTheme();
    if (location.protocol === "file:") {
      const preview = new URL("http://127.0.0.1:8765/");
      preview.hash = location.hash;
      const study = new URL(preview);
      study.hash = "#exams/differential-equations/study";
      const controls = make("div", "exam-catalog-controls");
      controls.append(
        link("Study by Topic", study.href, "exam-button exam-study-link"),
        link("Open the local preview", preview.href, "exam-button"),
        link("Back to About Me", "#about", "exam-back")
      );
      root.replaceChildren(
        make("h1", "page-title", "Past Exams"),
        make("p", "", "You opened the site as a file. Use the local preview to take exams or study by topic."),
        controls
      );
      return;
    }
    root.append(make("p", "", "Loading past exams…"));
    try {
      const subjects = await index(courseIndex);
      if (version !== routeVersion) return;
      let [slug, id, mode, topicId] = path?.split("/") ?? [];
      let subject = subjects.find(item => item.slug === slug);
      if (!subject && slug) {
        // Keep old bookmarks to exams from before the subject routes existed.
        subject = subjects.find(item => slug.startsWith(item.course.slice(2)));
        if (subject) [id, mode] = [slug, id];
      }
      if (!subject) {
        showSubjects(subjects);
        return;
      }
      const exams = [...await index(subject.readerManifest)].sort((a, b) => {
        const year = exam => exam.id.slice(-4);
        return year(b).localeCompare(year(a)) || a.id.at(-5).localeCompare(b.id.at(-5)) ||
          a.type.localeCompare(b.type, undefined, { numeric: true });
      });
      if (version !== routeVersion) return;
      if (id === "random") {
        const set = mode && randomPractice(subject, exams, mode);
        if (set) {
          active = new ExamSession(subject, set, "question");
          active.mount();
        } else {
          const units = hasTopics(subject) ? await studyUnits(subject, exams) : [];
          if (version !== routeVersion) return;
          randomBank(subject, exams, units, Boolean(mode));
        }
        return;
      }
      if (id === "study" && hasTopics(subject)) {
        const units = await studyUnits(subject, exams);
        if (version !== routeVersion) return;
        const unit = units.find(item => String(item.n) === mode);
        const topic = unit?.topics.find(item => item.id === topicId && item.questions.length);
        if (unit && (topic || topicId === "all")) {
          active = new ExamSession(subject, practiceExam(subject, exams, unit, topic), "question");
          active.mount();
        } else showStudyCatalog(subject, units, unit);
        return;
      }
      const exam = exams.find(item => item.id === id);
      const start = mode === "start";
      const supportsTour = typeof HTMLDialogElement !== "undefined" &&
        typeof HTMLDialogElement.prototype.showModal === "function";
      if (!exam) catalog(subject, exams);
      else if (start && !(previewTour && supportsTour)) showExamStart(subject, exam, () => {
        if (supportsTour) open(path, true);
        else location.hash = examUrl(subject, exam);
      });
      else {
        const attemptMode = ["timed", "untimed", "instant"].includes(mode) ? mode : "";
        const hasPdf = Boolean(exam.pdf);
        const requestedQuestion = (attemptMode ? topicId : mode) === "question";
        const questionView = Boolean(exam.questions.length) && (requestedQuestion || !hasPdf);
        const timedKey = exam.id + ".timed";
        const startTimer = mode === "timed" && !read(timedKey + ".timer", null) &&
          !read(timedKey + ".submission", null);
        const startTimerAfterTour = startTimer && supportsTour && !hasSeenExamTour();
        active = new ExamSession(subject, exam, questionView ? "question" : "pdf", attemptMode);
        active.startTimerAfterTour = startTimerAfterTour;
        active.startTimerOnMount = startTimer && !startTimerAfterTour;
        if (start) active.finishTourPreview = () => open(path);
        active.mount();
      }
    } catch (error) {
      if (version !== routeVersion) return;
      console.error(error);
      const message = error instanceof TypeError ? "Could not connect to the exam archive." : error.message;
      root.replaceChildren(make("p", "", message),
        button("Try again", () => open(path), "exam-button"), link("Back to About Me", "#about", "exam-back exam-question-source"));
    }
  }

  window.TainTubeExamReader = { open, close };
})();
