/**
 * Interactive visualization: Pure Bending & Neutral Axis
 *
 * Demonstrates:
 *  - Beam curvature under pure bending moment M (concave up for M > 0, concave down for M < 0)
 *  - Cross-section options: Rectangle, T-Section, and I-Beam
 *  - Neutral axis (NA) location at the centroid y_bar
 *  - Linear flexural stress profile: sigma(y) = -M * y / I (red = compression, blue = tension)
 */
(function () {
  function computeSection(b, h, shape) {
    if (shape === "t") {
      const bWeb = 0.38 * b;
      const hWeb = 0.78 * h;
      const bFlange = 1.25 * b;
      const hFlange = 0.22 * h;

      const aWeb = bWeb * hWeb;
      const yWeb = hWeb / 2;

      const aFlange = bFlange * hFlange;
      const yFlange = hWeb + hFlange / 2;

      const area = aWeb + aFlange;
      const yBar = (aWeb * yWeb + aFlange * yFlange) / area;

      const iWeb = (bWeb * Math.pow(hWeb, 3)) / 12 + aWeb * Math.pow(yWeb - yBar, 2);
      const iFlange = (bFlange * Math.pow(hFlange, 3)) / 12 + aFlange * Math.pow(yFlange - yBar, 2);
      const I = iWeb + iFlange;

      return {
        shape: "t",
        b,
        h,
        bWeb,
        hWeb,
        bFlange,
        hFlange,
        yBar,
        I,
        yTop: h - yBar,
        yBot: -yBar
      };
    }

    if (shape === "i") {
      const bFlange = b;
      const hFlange = 0.16 * h;
      const bWeb = 0.22 * b;
      const hWeb = h - 2 * hFlange;

      const aFlange = bFlange * hFlange;
      const aWeb = bWeb * hWeb;
      const yBar = h / 2;

      const dFlange = h / 2 - hFlange / 2;
      const iOneFlange = (bFlange * Math.pow(hFlange, 3)) / 12 + aFlange * Math.pow(dFlange, 2);
      const iFlanges = 2 * iOneFlange;
      const iWeb = (bWeb * Math.pow(hWeb, 3)) / 12;
      const I = iFlanges + iWeb;

      return {
        shape: "i",
        b,
        h,
        bFlange,
        hFlange,
        bWeb,
        hWeb,
        yBar,
        I,
        yTop: h - yBar,
        yBot: -yBar
      };
    }

    // Default: solid rectangle
    const yBar = h / 2;
    const I = (b * Math.pow(h, 3)) / 12;
    return {
      shape: "rect",
      b,
      h,
      yBar,
      I,
      yTop: h - yBar,
      yBot: -yBar
    };
  }

  const ink = "#181818";
  const muted = "#616161";
  const guide = "#e5e5e5";
  const neutral = "#555555";
  const compression = { line: "#ad392e", fill: "#f7b7ab", wash: "#fce8e3" };
  const tension = { line: "#2357a6", fill: "#a3c6fa", wash: "#e5efff" };
  const unstressed = { line: neutral, fill: "#eeeeee", wash: "#f7f7f7" };
  const momentLimit = 40;

  function stressColor(stress) {
    return stress === 0 ? unstressed : stress < 0 ? compression : tension;
  }

  function signedStress(stress) {
    const magnitude = Math.abs(stress).toFixed(1);
    if (magnitude === "0.0") return magnitude;
    return (stress < 0 ? "−" : "+") + magnitude;
  }

  function label(c, text, x, y, { size = 12, weight = 500, color = muted, align = "left" } = {}) {
    c.font = window.ConceptFramework.canvasFont(size, weight);
    c.fillStyle = color;
    c.textAlign = align;
    c.fillText(text, x, y);
  }

  function path(c, points, close = false) {
    c.beginPath();
    c.moveTo(points[0].x, points[0].y);
    for (const { x, y } of points.slice(1)) c.lineTo(x, y);
    if (close) c.closePath();
  }

  function line(c, x1, y1, x2, y2, color, width = 1) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(x1, y1);
    c.lineTo(x2, y2);
    c.stroke();
  }

  function drawMomentArc(c, x, y, side, clockwise) {
    const radius = 13;
    const middle = side < 0 ? Math.PI : 0;
    const span = Math.PI * 0.37;
    const direction = clockwise ? 1 : -1;
    const start = middle - direction * span;
    const end = middle + direction * span;
    const tipX = x + radius * Math.cos(end);
    const tipY = y + radius * Math.sin(end);
    const tangent = end + direction * Math.PI / 2;

    c.strokeStyle = ink;
    c.lineWidth = 1.5;
    c.beginPath();
    c.arc(x, y, radius, start, end, !clockwise);
    c.stroke();

    path(c, [
      { x: tipX - 6 * Math.cos(tangent - 0.5), y: tipY - 6 * Math.sin(tangent - 0.5) },
      { x: tipX, y: tipY },
      { x: tipX - 6 * Math.cos(tangent + 0.5), y: tipY - 6 * Math.sin(tangent + 0.5) }
    ]);
    c.stroke();
    label(c, "M", x + side * 2, y + 4, { color: ink, align: "center" });
  }

  function drawBeam(c, x, y, w, h, sec, moment, sigmaTop, sigmaBot) {
    const cx = x + w / 2;
    const cy = y + h / 2;
    const halfLength = Math.min(142, w / 2 - 44);
    const scale = 0.30;
    const refI = (100 * 200 ** 3) / 12;
    const stiffnessFactor = Math.max(0.6, Math.min(1.35, (refI / sec.I) ** 0.35));
    const endAngle = (moment / momentLimit) * 0.48 * stiffnessFactor;
    label(c, "Beam side view", cx, y + 22, { align: "center", color: ink });

    function fiber(offset) {
      return Array.from({ length: 41 }, (_, i) => {
        const fraction = i / 20 - 1;
        if (endAngle === 0) return { x: cx + fraction * halfLength, y: cy + offset };
        const radius = halfLength / endAngle;
        const angle = fraction * endAngle;
        return {
          x: cx + (radius + offset) * Math.sin(angle),
          y: cy - radius + (radius + offset) * Math.cos(angle)
        };
      });
    }

    const top = fiber(-sec.yTop * scale);
    const bottom = fiber(-sec.yBot * scale);
    const center = fiber(0);
    const sections = [
      { edge: top, stress: sigmaTop, offset: -sec.yTop * scale },
      { edge: bottom, stress: sigmaBot, offset: -sec.yBot * scale }
    ];

    c.setLineDash([3, 5]);
    line(c, x + 16, cy, x + w - 16, cy, guide);
    c.setLineDash([]);

    for (const { edge, stress, offset } of sections) {
      const color = stressColor(stress);
      const fill = c.createLinearGradient(cx, cy, cx, cy + offset);
      fill.addColorStop(0, color.wash);
      fill.addColorStop(1, color.fill);
      path(c, edge.concat(center.slice().reverse()), true);
      c.fillStyle = fill;
      c.fill();
    }

    for (let i = 4; i < 40; i += 4) {
      line(c, top[i].x, top[i].y, bottom[i].x, bottom[i].y, "#18181828");
    }

    path(c, top.concat(bottom.slice().reverse()), true);
    c.strokeStyle = ink;
    c.lineWidth = 1.5;
    c.stroke();

    c.setLineDash([5, 4]);
    path(c, center);
    c.strokeStyle = neutral;
    c.lineWidth = 1.5;
    c.stroke();
    c.setLineDash([]);

    if (moment !== 0) {
      drawMomentArc(c, center[0].x - 16, center[0].y, -1, moment > 0);
      drawMomentArc(c, center[40].x + 16, center[40].y, 1, moment < 0);
      label(c, sigmaTop < 0 ? "Compression" : "Tension", cx, top[20].y - 10, {
        align: "center", color: stressColor(sigmaTop).line
      });
      label(c, sigmaBot < 0 ? "Compression" : "Tension", cx, bottom[20].y + 18, {
        align: "center", color: stressColor(sigmaBot).line
      });
    }

    label(c, moment === 0 ? "No bending stress" : "Curvature exaggerated", cx, y + h - 12, {
      align: "center", size: 11
    });
  }

  function drawSectionAndStress(c, x, y, w, h, sec, sigmaTop, sigmaBot) {
    const sectionX = x + w * 0.235;
    const plotLeft = x + w * 0.45;
    const plotRight = x + w - 22;
    const axisX = (plotLeft + plotRight) / 2;
    const halfPlot = (plotRight - plotLeft) / 2;
    const scale = Math.min(0.40, (w * 0.40 - 30) / 200);
    const height = sec.h * scale;
    const top = y + h / 2 + 11 - height / 2;
    const bottom = top + height;
    const na = top + sec.yTop * scale;

    label(c, "Cross section", sectionX, y + 22, { align: "center", color: ink });
    label(c, "Normal stress (MPa)", axisX, y + 22, { align: "center", color: ink });

    const shape = sec.shape === "rect"
      ? [[sec.b, 0], [sec.b, sec.h]]
      : [[sec.bFlange, 0], [sec.bFlange, sec.hFlange],
         [sec.bWeb, sec.hFlange], [sec.bWeb, sec.hFlange + sec.hWeb]];
    if (sec.shape === "i") {
      shape.push([sec.bFlange, sec.h - sec.hFlange], [sec.bFlange, sec.h]);
    }

    const left = shape.map(([width, depth]) => ({ x: sectionX - width * scale / 2, y: top + depth * scale }));
    const right = shape.map(([width, depth]) => ({ x: sectionX + width * scale / 2, y: top + depth * scale }));
    const fill = c.createLinearGradient(0, top, 0, bottom);
    fill.addColorStop(0, stressColor(sigmaTop).fill);
    fill.addColorStop(sec.yTop / sec.h, "#ffffff");
    fill.addColorStop(1, stressColor(sigmaBot).fill);
    path(c, left.concat(right.reverse()), true);
    c.fillStyle = fill;
    c.fill();
    c.strokeStyle = ink;
    c.lineWidth = 1.5;
    c.stroke();

    const plotTop = y + 42;
    const plotBottom = y + h - 30;
    // Fix the scale across the moment sweep. Section geometry still sets the range.
    const peakAtLimit = momentLimit * 1e6 * Math.max(sec.yTop, -sec.yBot) / sec.I;
    const maxStress = Math.ceil(peakAtLimit / 10) * 10;
    for (const tick of [-1, 0, 1]) {
      const tickX = axisX + tick * halfPlot;
      line(c, tickX, plotTop, tickX, plotBottom, tick === 0 ? neutral : guide);
      const tickText = tick === 0 ? "0" : `${tick < 0 ? "−" : "+"}${maxStress}`;
      label(c, tickText, tickX, plotBottom + 18, { align: "center", size: 11 });
    }
    line(c, plotLeft, plotBottom, plotRight, plotBottom, guide);

    for (const [stress, fiberY, fiberWidth] of [[sigmaTop, top, shape[0][0]], [sigmaBot, bottom, shape.at(-1)[0]]]) {
      line(c, sectionX + fiberWidth * scale / 2 + 4, fiberY, plotRight, fiberY, guide);
      const stressX = axisX + (stress / maxStress) * halfPlot;
      const color = stressColor(stress);
      path(c, [{ x: axisX, y: na }, { x: axisX, y: fiberY }, { x: stressX, y: fiberY }], true);
      c.fillStyle = color.wash;
      c.fill();
      line(c, axisX, na, stressX, fiberY, color.line, 2);
      c.fillStyle = color.line;
      c.beginPath();
      c.arc(stressX, fiberY, 3, 0, Math.PI * 2);
      c.fill();
      label(c, signedStress(stress), stressX, fiberY + (fiberY === top ? -7 : 14), {
        align: stressX < axisX ? "left" : "right", size: 11, color: color.line
      });
    }

    c.setLineDash([5, 4]);
    line(c, x + 16, na, plotRight, na, neutral, 1.5);
    c.setLineDash([]);
    c.fillStyle = neutral;
    c.beginPath();
    c.arc(sectionX, na, 3.5, 0, Math.PI * 2);
    c.fill();
    const axisLabelX = x + 5;
    label(c, "+y", axisLabelX, na - 24, { color: ink });
    label(c, "NA", axisLabelX, na - 6, { size: 10 });
    label(c, "−y", axisLabelX, na + 20, { color: ink });
  }
  const sectionOptions = [
    { value: "rect", label: "Rectangle" },
    { value: "t", label: "T-Section" },
    { value: "i", label: "I-Beam" }
  ];

  window.ConceptFramework.register({
    id: "pure-bending-neutral-axis",
    subject: "Statics",
    topic: "Stress & Bending",
    title: "Pure Bending & Neutral Axis",
    category: "engineering",
    status: "interactive",
    summary:
      "In pure bending, the bending moment is constant and transverse shear is zero. The neutral axis passes through the centroid, where normal stress is zero. As the beam bends, material farther from this axis stretches or compresses more. The stress magnitude grows in direct proportion to that distance, so the outer surface farthest from the neutral axis has the greatest stress magnitude. +y is above the neutral axis, and −y is below it.",
    formula: "\\sigma(y) = -\\frac{M y}{I} \\qquad \\sigma(0) = 0",
    formulaText: "σ(y) = −M·y / I    σ(0) = 0",
    worksheet: "assets/worksheets/pure-bending-worksheet.pdf",
    worksheetTopics: [
      "Static equilibrium and support reactions",
      "Shear force and bending moment diagrams",
      "Identifying a region of pure bending",
      "Locating the neutral axis of a T-section",
      "Finding the second moment of area with the parallel-axis theorem",
      "Calculating maximum tensile and compressive bending stresses"
    ],
    solutionPdf: "assets/worksheets/pure-bending-worked-solution.pdf",
    solutionVideo: "assets/videos/t-beam-worked-solution.mp4",
    solutionVideoPoster: "assets/videos/t-beam-worked-solution-preview.webp",
    controls: [
      {
        id: "section",
        label: "Cross section",
        type: "select",
        value: "rect",
        options: sectionOptions
      },
      { id: "moment", label: "Bending moment (M)", type: "range", min: -momentLimit, max: momentLimit, step: 1, value: 20, unit: "kN·m" },
      { id: "height", label: "Section height (h)", type: "range", min: 100, max: 300, step: 10, value: 200, unit: "mm" },
      { id: "width", label: "Base width (b)", type: "range", min: 60, max: 160, step: 5, value: 100, unit: "mm" }
    ],
    mount(ctx) {
      const stackBelow = 560;
      ctx.stage.classList.add("pure-bending-stage");
      ctx.onCleanup(() => ctx.stage.classList.remove("pure-bending-stage"));
      const stage = ctx.createCanvas((width) => width < stackBelow ? 455 : 260);
      const c = stage.ctx;
      stage.canvas.setAttribute("role", "img");

      function render() {
        const { width: w, height: h } = stage;
        const { moment, height, width, section } = ctx.state;
        const sec = computeSection(width, height, section);
        const sigmaTop = -(moment * 1e6 * sec.yTop) / sec.I;
        const sigmaBot = -(moment * 1e6 * sec.yBot) / sec.I;
        const shapeName = sectionOptions.find(({ value }) => value === section).label;
        const topStress = signedStress(sigmaTop);
        const bottomStress = signedStress(sigmaBot);
        const stacked = w < stackBelow;
        const inset = w < 360 ? 8 : 12;
        const innerWidth = w - inset * 2;
        const beamWidth = stacked ? innerWidth : Math.round((innerWidth - 12) * 0.47);
        const beamHeight = stacked ? 205 : h - inset * 2;
        const sectionX = stacked ? inset : inset + beamWidth + 12;
        const sectionY = stacked ? inset + beamHeight + 12 : inset;
        const sectionWidth = w - sectionX - inset;

        c.clearRect(0, 0, w, h);
        c.lineCap = "round";
        c.lineJoin = "round";
        drawBeam(c, inset, inset, beamWidth, beamHeight, sec, moment, sigmaTop, sigmaBot);
        if (!stacked) line(c, sectionX - 6, inset + 4, sectionX - 6, h - inset - 4, guide);
        drawSectionAndStress(c, sectionX, sectionY, sectionWidth, h - sectionY - inset, sec, sigmaTop, sigmaBot);

        stage.canvas.setAttribute("aria-label",
          `${shapeName} under ${moment} kN·m. Top stress ${topStress} MPa. Bottom stress ${bottomStress} MPa. Neutral axis ${sec.yBar.toFixed(1)} mm above the bottom. Positive y is above the neutral axis and negative y is below it.`);
      }

      stage.onResize(render);
      ctx.onUpdate(render);
      render();
    }
  });
})();
