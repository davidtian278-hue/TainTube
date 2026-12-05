/**
 * Interactive visualization: Pure Bending & Neutral Axis
 *
 * Demonstrates:
 *  - Beam curvature under pure bending moment M (concave up for M > 0, concave down for M < 0)
 *  - Cross-section options: Rectangle, T-Section, and I-Beam
 *  - Neutral axis (NA) location at the centroid y_bar
 *  - Linear flexural stress profile: sigma(y) = -M * y / I (red = compression, blue = tension)
 *  - Live KaTeX readout of y_bar, I_NA, cross-sectional area A, and peak stresses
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
        area,
        yBar,
        I,
        flangeShare: iFlange / I,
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
      const area = 2 * aFlange + aWeb;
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
        area,
        yBar,
        I,
        flangeShare: iFlanges / I,
        yTop: h - yBar,
        yBot: -yBar
      };
    }

    // Default: solid rectangle
    const area = b * h;
    const yBar = h / 2;
    const I = (b * Math.pow(h, 3)) / 12;
    return {
      shape: "rect",
      b,
      h,
      area,
      yBar,
      I,
      flangeShare: null,
      yTop: h - yBar,
      yBot: -yBar
    };
  }

  function drawArrowHead(c, x, y, angle, size) {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x - size * Math.cos(angle - Math.PI / 6), y - size * Math.sin(angle - Math.PI / 6));
    c.moveTo(x, y);
    c.lineTo(x - size * Math.cos(angle + Math.PI / 6), y - size * Math.sin(angle + Math.PI / 6));
    c.stroke();
  }

  function drawMomentArc(c, cx, cy, r, side, isClockwise) {
    c.save();
    c.strokeStyle = "#181818";
    c.lineWidth = 1.5;

    const span = Math.PI * 0.35;
    let start;
    let end;
    if (side === "left") {
      start = isClockwise ? Math.PI - span : Math.PI + span;
      end = isClockwise ? Math.PI + span : Math.PI - span;
    } else {
      start = isClockwise ? -span : span;
      end = isClockwise ? span : -span;
    }

    c.beginPath();
    c.arc(cx, cy, r, start, end, !isClockwise);
    c.stroke();

    const tipX = cx + r * Math.cos(end);
    const tipY = cy + r * Math.sin(end);
    const tangent = isClockwise ? end + Math.PI / 2 : end - Math.PI / 2;
    drawArrowHead(c, tipX, tipY, tangent, 6);
    c.restore();
  }

  window.ConceptFramework.register({
    id: "pure-bending-neutral-axis",
    subject: "Statics",
    topic: "Stress & Bending",
    title: "Pure Bending & Neutral Axis",
    category: "engineering",
    status: "interactive",
    summary:
      "Where transverse shear is zero and bending moment is constant, plane cross sections rotate linearly about the centroidal neutral axis—creating compression on one side and tension on the other.",
    formula: "\\sigma(y) = -\\frac{M y}{I} \\qquad (\\sigma = 0 \\text{ at the Neutral Axis, } y = 0)",
    formulaText: "σ(y) = −M·y / I    (σ = 0 at the Neutral Axis, y = 0)",
    controls: [
      {
        id: "section",
        label: "Cross section",
        type: "select",
        value: "rect",
        options: [
          { value: "rect", label: "Rectangle" },
          { value: "t", label: "T-Section" },
          { value: "i", label: "I-Beam" }
        ]
      },
      { id: "moment", label: "Bending moment (M)", type: "range", min: -40, max: 40, step: 1, value: 20, unit: "kN·m" },
      { id: "height", label: "Section height (h)", type: "range", min: 100, max: 300, step: 10, value: 200, unit: "mm" },
      { id: "width", label: "Base width (b)", type: "range", min: 60, max: 160, step: 10, value: 100, unit: "mm" }
    ],
    notes: [
      "Why the middle doesn't need to be reinforced: Because flexural stress grows linearly with distance from the neutral axis ($\\sigma = -My/I$), material near the middle ($y \\approx 0$) carries almost zero bending stress and contributes very little to bending stiffness.",
      "By the parallel-axis theorem ($I = \\sum (\\bar{I} + A d^2)$), moving material away from the neutral axis increases $I_{\\text{NA}}$ with the square of the distance $d$. Switching to the I-Beam cuts over half the cross-sectional area from the middle while keeping around 75% of the solid rectangle's bending resistance—with the outer flanges carrying roughly 90% of $I_{\\text{NA}}$.",
      "Switch to the T-Section to see how an asymmetric shape shifts $\\bar{y}$ upward toward the flange, making the peak tensile and compressive stresses unequal under the same bending moment. (In beams with transverse shear, a thin middle web is still kept to hold the flanges apart and carry shear.)"
    ],
    mount(ctx) {
      const stage = ctx.createCanvas(320);
      const readout = ctx.createReadout();
      const c = stage.ctx;

      function render() {
        const W = stage.width;
        const H = stage.height;
        const { moment, height, width, section } = ctx.state;
        const sec = computeSection(width, height, section);

        const sigmaTop = -(moment * 1e6 * sec.yTop) / sec.I;
        const sigmaBot = -(moment * 1e6 * sec.yBot) / sec.I;

        c.clearRect(0, 0, W, H);
        c.fillStyle = "#ffffff";
        c.fillRect(0, 0, W, H);

        const compact = W < 470;
        const leftWidth = compact ? W : Math.floor(W * 0.54);
        const rightX = compact ? 0 : leftWidth;
        const rightWidth = compact ? W : W - leftWidth;

        if (!compact) {
          c.strokeStyle = "#e5e5e5";
          c.lineWidth = 1;
          c.beginPath();
          c.moveTo(leftWidth, 18);
          c.lineTo(leftWidth, H - 18);
          c.stroke();
        }

        // --- LEFT PANEL: DEFORMED BEAM IN PURE BENDING ---
        const panelCenterX = leftWidth / 2;
        const beamCy = compact ? 150 : 162;
        const beamHalfLen = Math.min(110, leftWidth * 0.34);
        const pxScale = (compact ? 68 : 88) / 300;
        const beamH = sec.h * pxScale;
        const yBarPx = sec.yBar * pxScale;
        const topDistPx = beamH - yBarPx;
        const botDistPx = yBarPx;

        const refI = (100 * Math.pow(200, 3)) / 12;
        const stiffnessFactor = Math.max(0.6, Math.min(1.35, Math.pow(refI / sec.I, 0.35)));
        const visualBend = (moment / 40) * 0.0042 * stiffnessFactor;

        c.fillStyle = "#666666";
        c.font = "11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
        c.textAlign = "left";
        c.fillText("BEAM SEGMENT (SIDE VIEW)", 18, 24);

        const steps = 40;
        const neutralPts = [];
        const topPts = [];
        const botPts = [];

        for (let i = 0; i <= steps; i++) {
          const t = (i / steps) * 2 - 1;
          const x0 = t * beamHalfLen;
          if (Math.abs(visualBend) < 1e-6) {
            neutralPts.push({ x: panelCenterX + x0, y: beamCy });
            topPts.push({ x: panelCenterX + x0, y: beamCy - topDistPx });
            botPts.push({ x: panelCenterX + x0, y: beamCy + botDistPx });
          } else {
            const R = 1 / visualBend;
            const theta = x0 / R;
            const cxArc = panelCenterX;
            const cyArc = beamCy - R;

            neutralPts.push({
              x: cxArc + R * Math.sin(theta),
              y: cyArc + R * Math.cos(theta)
            });
            topPts.push({
              x: cxArc + (R - topDistPx) * Math.sin(theta),
              y: cyArc + (R - topDistPx) * Math.cos(theta)
            });
            botPts.push({
              x: cxArc + (R + botDistPx) * Math.sin(theta),
              y: cyArc + (R + botDistPx) * Math.cos(theta)
            });
          }
        }

        c.strokeStyle = "#181818";
        c.lineWidth = 1.6;
        c.beginPath();
        topPts.forEach((p, idx) => (idx === 0 ? c.moveTo(p.x, p.y) : c.lineTo(p.x, p.y)));
        for (let i = botPts.length - 1; i >= 0; i--) {
          c.lineTo(botPts[i].x, botPts[i].y);
        }
        c.closePath();
        c.stroke();

        c.strokeStyle = "#d4d4d4";
        c.lineWidth = 1;
        for (let i = 5; i < steps; i += 5) {
          c.beginPath();
          c.moveTo(topPts[i].x, topPts[i].y);
          c.lineTo(botPts[i].x, botPts[i].y);
          c.stroke();
        }

        c.save();
        c.setLineDash([4, 4]);
        c.strokeStyle = "#181818";
        c.lineWidth = 1.2;
        c.beginPath();
        neutralPts.forEach((p, idx) => (idx === 0 ? c.moveTo(p.x, p.y) : c.lineTo(p.x, p.y)));
        c.stroke();
        c.restore();

        if (Math.abs(moment) > 0) {
          const leftEnd = neutralPts[0];
          const rightEnd = neutralPts[neutralPts.length - 1];
          const positiveM = moment > 0;
          drawMomentArc(c, leftEnd.x - 14, leftEnd.y, 14, "left", positiveM);
          drawMomentArc(c, rightEnd.x + 14, rightEnd.y, 14, "right", !positiveM);
        }

        const COMP_COLOR = "#c92a2a";
        const TENS_COLOR = "#1d4ed8";

        c.font = "11px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
        c.textAlign = "center";
        const topMid = topPts[Math.floor(steps / 2)];
        const botMid = botPts[Math.floor(steps / 2)];

        function drawFiberCue(midX, y, fiberState) {
          const label =
            fiberState === 0 ? "Unstressed (M = 0)" : fiberState < 0 ? "Compression (−)" : "Tension (+)";
          const color = fiberState === 0 ? "#666666" : fiberState < 0 ? COMP_COLOR : TENS_COLOR;
          c.fillStyle = color;
          c.fillText(label, midX, y);

          if (fiberState !== 0) {
            const halfText = c.measureText(label).width / 2;
            const gap = 8;
            const len = 14;
            c.save();
            c.strokeStyle = color;
            c.lineWidth = 1.4;
            const ay = y - 3.5;

            if (fiberState < 0) {
              const lxStart = midX - halfText - gap - len;
              const lxEnd = midX - halfText - gap;
              c.beginPath();
              c.moveTo(lxStart, ay);
              c.lineTo(lxEnd, ay);
              c.stroke();
              drawArrowHead(c, lxEnd, ay, 0, 4.5);

              const rxStart = midX + halfText + gap + len;
              const rxEnd = midX + halfText + gap;
              c.beginPath();
              c.moveTo(rxStart, ay);
              c.lineTo(rxEnd, ay);
              c.stroke();
              drawArrowHead(c, rxEnd, ay, Math.PI, 4.5);
            } else {
              const lxStart = midX - halfText - gap;
              const lxEnd = midX - halfText - gap - len;
              c.beginPath();
              c.moveTo(lxStart, ay);
              c.lineTo(lxEnd, ay);
              c.stroke();
              drawArrowHead(c, lxEnd, ay, Math.PI, 4.5);

              const rxStart = midX + halfText + gap;
              const rxEnd = midX + halfText + gap + len;
              c.beginPath();
              c.moveTo(rxStart, ay);
              c.lineTo(rxEnd, ay);
              c.stroke();
              drawArrowHead(c, rxEnd, ay, 0, 4.5);
            }
            c.restore();
          }
        }

        drawFiberCue(topMid.x, topMid.y - 12, moment === 0 ? 0 : moment > 0 ? -1 : 1);
        drawFiberCue(botMid.x, botMid.y + 18, moment === 0 ? 0 : moment > 0 ? 1 : -1);

        // --- RIGHT PANEL: CROSS-SECTION + STRESS PROFILE ---
        if (!compact) {
          c.fillStyle = "#666666";
          c.font = "11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
          c.textAlign = "left";
          c.fillText("CROSS SECTION", rightX + 18, 24);
          c.fillText("STRESS σ(y)", rightX + rightWidth * 0.56, 24);

          const secCenterX = rightX + rightWidth * 0.30;
          const secBottomY = beamCy + botDistPx;
          const secTopY = secBottomY - beamH;
          const naY = secBottomY - yBarPx;

          c.strokeStyle = "#181818";
          c.lineWidth = 1.5;
          c.fillStyle = "#f5f5f5";

          if (sec.shape === "rect") {
            const wPx = sec.b * pxScale;
            c.fillRect(secCenterX - wPx / 2, secTopY, wPx, beamH);
            c.strokeRect(secCenterX - wPx / 2, secTopY, wPx, beamH);
          } else if (sec.shape === "t") {
            const wf = sec.bFlange * pxScale;
            const hf = sec.hFlange * pxScale;
            const ww = sec.bWeb * pxScale;
            const hw = sec.hWeb * pxScale;

            c.beginPath();
            c.moveTo(secCenterX - wf / 2, secTopY);
            c.lineTo(secCenterX + wf / 2, secTopY);
            c.lineTo(secCenterX + wf / 2, secTopY + hf);
            c.lineTo(secCenterX + ww / 2, secTopY + hf);
            c.lineTo(secCenterX + ww / 2, secTopY + hf + hw);
            c.lineTo(secCenterX - ww / 2, secTopY + hf + hw);
            c.lineTo(secCenterX - ww / 2, secTopY + hf);
            c.lineTo(secCenterX - wf / 2, secTopY + hf);
            c.closePath();
            c.fill();
            c.stroke();
          } else {
            // I-Beam
            const wf = sec.bFlange * pxScale;
            const hf = sec.hFlange * pxScale;
            const ww = sec.bWeb * pxScale;
            const hw = sec.hWeb * pxScale;

            c.beginPath();
            c.moveTo(secCenterX - wf / 2, secTopY);
            c.lineTo(secCenterX + wf / 2, secTopY);
            c.lineTo(secCenterX + wf / 2, secTopY + hf);
            c.lineTo(secCenterX + ww / 2, secTopY + hf);
            c.lineTo(secCenterX + ww / 2, secTopY + hf + hw);
            c.lineTo(secCenterX + wf / 2, secTopY + hf + hw);
            c.lineTo(secCenterX + wf / 2, secBottomY);
            c.lineTo(secCenterX - wf / 2, secBottomY);
            c.lineTo(secCenterX - wf / 2, secTopY + hf + hw);
            c.lineTo(secCenterX - ww / 2, secTopY + hf + hw);
            c.lineTo(secCenterX - ww / 2, secTopY + hf);
            c.lineTo(secCenterX - wf / 2, secTopY + hf);
            c.closePath();
            c.fill();
            c.stroke();
          }

          const axisX = rightX + rightWidth * 0.70;
          c.save();
          c.setLineDash([4, 4]);
          c.strokeStyle = "#181818";
          c.lineWidth = 1;
          c.beginPath();
          c.moveTo(secCenterX - 40, naY);
          c.lineTo(axisX + 42, naY);
          c.stroke();
          c.restore();

          c.fillStyle = "#666666";
          c.font = "10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
          c.textAlign = "right";
          c.fillText("NA", secCenterX - 44, naY + 3);

          c.strokeStyle = "#999999";
          c.lineWidth = 1;
          c.beginPath();
          c.moveTo(axisX, secTopY - 8);
          c.lineTo(axisX, secBottomY + 8);
          c.stroke();

          const maxBar = Math.min(48, rightWidth * 0.21);
          const refStress = 70;
          const peakAbs = Math.max(Math.abs(sigmaTop), Math.abs(sigmaBot));
          const pxPerMPa = peakAbs > refStress ? maxBar / peakAbs : maxBar / refStress;

          const xTop = axisX + sigmaTop * pxPerMPa;
          const xBot = axisX + sigmaBot * pxPerMPa;

          if (Math.abs(moment) > 0) {
            c.lineWidth = 1.6;

            c.strokeStyle = sigmaTop < 0 ? COMP_COLOR : TENS_COLOR;
            c.beginPath();
            c.moveTo(axisX, secTopY);
            c.lineTo(xTop, secTopY);
            c.lineTo(axisX, naY);
            c.stroke();

            c.strokeStyle = sigmaBot < 0 ? COMP_COLOR : TENS_COLOR;
            c.beginPath();
            c.moveTo(axisX, naY);
            c.lineTo(xBot, secBottomY);
            c.lineTo(axisX, secBottomY);
            c.stroke();
          }

          const arrowRows = 8;
          c.lineWidth = 1.25;
          for (let i = 0; i <= arrowRows; i++) {
            const frac = i / arrowRows;
            const yy = secTopY + frac * beamH;
            const localSigma = sigmaTop + frac * (sigmaBot - sigmaTop);
            const xx = axisX + localSigma * pxPerMPa;
            if (Math.abs(xx - axisX) > 3.5) {
              c.strokeStyle = localSigma < 0 ? COMP_COLOR : TENS_COLOR;
              c.beginPath();
              c.moveTo(axisX, yy);
              c.lineTo(xx, yy);
              c.stroke();
              const dir = xx > axisX ? 0 : Math.PI;
              drawArrowHead(c, xx, yy, dir, 4.5);
            }
          }

          c.font = "11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
          c.textAlign = "center";
          c.fillStyle = Math.abs(sigmaTop) < 0.05 ? "#666666" : sigmaTop < 0 ? COMP_COLOR : TENS_COLOR;
          c.fillText(`${sigmaTop >= 0 ? "+" : ""}${sigmaTop.toFixed(1)} MPa`, axisX, secTopY - 14);
          c.fillStyle = Math.abs(sigmaBot) < 0.05 ? "#666666" : sigmaBot < 0 ? COMP_COLOR : TENS_COLOR;
          c.fillText(`${sigmaBot >= 0 ? "+" : ""}${sigmaBot.toFixed(1)} MPa`, axisX, secBottomY + 22);
        }

        // Live KaTeX LaTeX readouts below the canvas
        const iMillions = (sec.I / 1e6).toFixed(2);
        const areaText = Math.round(sec.area).toLocaleString("en-US");
        const topStr = `${sigmaTop >= 0 ? "+" : ""}${sigmaTop.toFixed(1)}`;
        const botStr = `${sigmaBot >= 0 ? "+" : ""}${sigmaBot.toFixed(1)}`;

        const readoutItems = [
          {
            latex: `\\bar{y} = ${sec.yBar.toFixed(1)}\\text{ mm}`,
            text: `y_bar = ${sec.yBar.toFixed(1)} mm`
          },
          {
            latex: `I_{\\text{NA}} = ${iMillions} \\times 10^6\\text{ mm}^4`,
            text: `I_NA = ${iMillions} × 10^6 mm^4`
          },
          {
            latex: `A = ${areaText}\\text{ mm}^2`,
            text: `A = ${areaText} mm^2`
          },
          {
            latex: `\\sigma_{\\text{top}} = ${topStr}\\text{ MPa},\\; \\sigma_{\\text{bot}} = ${botStr}\\text{ MPa}`,
            text: `σ_top = ${topStr} MPa, σ_bot = ${botStr} MPa`
          }
        ];

        if (sec.flangeShare !== null) {
          const flangePct = (sec.flangeShare * 100).toFixed(0);
          readoutItems.push({
            latex: `\\text{Flange share of } I_{\\text{NA}} \\approx ${flangePct}\\%`,
            text: `Flange share of I_NA ≈ ${flangePct}%`
          });
        }

        readout.setItems(readoutItems);
      }

      stage.onResize(render);
      ctx.onUpdate(render);
      render();
    }
  });
})();
