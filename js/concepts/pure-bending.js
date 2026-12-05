/**
 * Interactive visualization: Pure Bending & Neutral Axis
 *
 * Demonstrates:
 *  - Beam curvature under pure bending moment M (concave up for M > 0, concave down for M < 0)
 *  - Plane sections remaining plane, stretching on the tension side and shortening on the compression side
 *  - Neutral axis (NA) location at the centroid y_bar (mid-height for rectangle, shifted for T-section)
 *  - Linear flexural stress profile: sigma(y) = -M * y / I
 */
(function () {
  function computeSection(b, h, isTSection) {
    if (!isTSection) {
      const area = b * h;
      const yBar = h / 2;
      const I = (b * Math.pow(h, 3)) / 12;
      return {
        isTSection: false,
        b,
        h,
        area,
        yBar,
        I,
        yTop: h - yBar,
        yBot: -yBar
      };
    }

    // T-section dimensions proportional to b and h
    const bWeb = 0.42 * b;
    const hWeb = 0.76 * h;
    const bFlange = 1.55 * b;
    const hFlange = 0.24 * h;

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
      isTSection: true,
      b,
      h,
      bWeb,
      hWeb,
      bFlange,
      hFlange,
      area,
      yBar,
      I,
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

    // Mirror the 126-degree arc cleanly across the left (around pi) and right (around 0) ends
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
    title: "Pure Bending & Neutral Axis",
    category: "engineering",
    status: "interactive",
    summary:
      "Where transverse shear is zero and bending moment is constant, plane cross sections rotate linearly about the centroidal neutral axis—creating compression on one side and tension on the other.",
    formula: "\\sigma(y) = -\\frac{M y}{I} \\qquad (\\sigma = 0 \\text{ at the Neutral Axis, } y = 0)",
    formulaText: "σ(y) = −M·y / I    (σ = 0 at the Neutral Axis, y = 0)",
    controls: [
      { id: "moment", label: "Bending moment (M)", type: "range", min: -40, max: 40, step: 1, value: 20, unit: "kN·m" },
      { id: "height", label: "Section height (h)", type: "range", min: 100, max: 300, step: 10, value: 200, unit: "mm" },
      { id: "width", label: "Base width (b)", type: "range", min: 60, max: 160, step: 10, value: 100, unit: "mm" },
      { id: "tSection", label: "Use asymmetric T-section (shifts Neutral Axis)", type: "checkbox", value: false }
    ],
    notes: [
      "Toggle the T-section to see how shifting the centroidal Neutral Axis upward changes the peak tensile and compressive stresses even under the same bending moment.",
      "Positive M bends the beam concave-up (compression on top, tension on bottom). Reversing M flips both curvature and stress signs."
    ],
    mount(ctx) {
      const stage = ctx.createCanvas(360);
      const c = stage.ctx;

      function render() {
        const W = stage.width;
        const H = stage.height;
        const { moment, height, width, tSection } = ctx.state;
        const sec = computeSection(width, height, Boolean(tSection));

        // Stresses in MPa: M (kN*m) -> N*mm via 1e6; y in mm; I in mm^4
        const sigmaTop = -(moment * 1e6 * sec.yTop) / sec.I;
        const sigmaBot = -(moment * 1e6 * sec.yBot) / sec.I;

        c.clearRect(0, 0, W, H);
        c.fillStyle = "#ffffff";
        c.fillRect(0, 0, W, H);

        const compact = W < 470;
        const leftWidth = compact ? W : Math.floor(W * 0.54);
        const rightX = compact ? 0 : leftWidth;
        const rightWidth = compact ? W : W - leftWidth;

        // Divider between Beam View and Cross-Section / Stress Profile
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
        const beamCy = compact ? 105 : 152;
        const beamHalfLen = Math.min(110, leftWidth * 0.34);
        const pxScale = (compact ? 64 : 88) / 300;
        const beamH = sec.h * pxScale;
        const yBarPx = sec.yBar * pxScale;
        const topDistPx = beamH - yBarPx;
        const botDistPx = yBarPx;

        // Visual curvature proportional to moment M, tempered by section stiffness (I_ref / I)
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

            const rNa = R;
            const rTop = R - topDistPx;
            const rBot = R + botDistPx;

            neutralPts.push({
              x: cxArc + rNa * Math.sin(theta),
              y: cyArc + rNa * Math.cos(theta)
            });
            topPts.push({
              x: cxArc + rTop * Math.sin(theta),
              y: cyArc + rTop * Math.cos(theta)
            });
            botPts.push({
              x: cxArc + rBot * Math.sin(theta),
              y: cyArc + rBot * Math.cos(theta)
            });
          }
        }

        // Beam outline
        c.strokeStyle = "#181818";
        c.lineWidth = 1.6;
        c.beginPath();
        topPts.forEach((p, idx) => (idx === 0 ? c.moveTo(p.x, p.y) : c.lineTo(p.x, p.y)));
        for (let i = botPts.length - 1; i >= 0; i--) {
          c.lineTo(botPts[i].x, botPts[i].y);
        }
        c.closePath();
        c.stroke();

        // Cross-section slices showing plane sections remain plane
        c.strokeStyle = "#d4d4d4";
        c.lineWidth = 1;
        for (let i = 5; i < steps; i += 5) {
          c.beginPath();
          c.moveTo(topPts[i].x, topPts[i].y);
          c.lineTo(botPts[i].x, botPts[i].y);
          c.stroke();
        }

        // Neutral axis dashed line
        c.save();
        c.setLineDash([4, 4]);
        c.strokeStyle = "#181818";
        c.lineWidth = 1.2;
        c.beginPath();
        neutralPts.forEach((p, idx) => (idx === 0 ? c.moveTo(p.x, p.y) : c.lineTo(p.x, p.y)));
        c.stroke();
        c.restore();

        // Moment arrows at left and right ends (mirrored)
        if (Math.abs(moment) > 0) {
          const leftEnd = neutralPts[0];
          const rightEnd = neutralPts[neutralPts.length - 1];
          const positiveM = moment > 0;
          drawMomentArc(c, leftEnd.x - 14, leftEnd.y, 14, "left", positiveM);
          drawMomentArc(c, rightEnd.x + 14, rightEnd.y, 14, "right", !positiveM);
        }

        const COMP_COLOR = "#c92a2a";
        const TENS_COLOR = "#1d4ed8";

        // Top & bottom fiber state annotations + red/blue compression/tension arrows
        c.font = "11px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
        c.textAlign = "center";
        const topMid = topPts[Math.floor(steps / 2)];
        const botMid = botPts[Math.floor(steps / 2)];

        function drawFiberCue(midX, y, state) {
          const label =
            state === 0 ? "Unstressed (M = 0)" : state < 0 ? "Compression (−)" : "Tension (+)";
          const color = state === 0 ? "#666666" : state < 0 ? COMP_COLOR : TENS_COLOR;
          c.fillStyle = color;
          c.fillText(label, midX, y);

          if (state !== 0) {
            const halfText = c.measureText(label).width / 2;
            const gap = 8;
            const len = 14;
            c.save();
            c.strokeStyle = color;
            c.lineWidth = 1.4;
            const ay = y - 3.5;

            if (state < 0) {
              // Inward red arrows (-> label <-)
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
              // Outward blue arrows (<- label ->)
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

        if (!compact) {
          c.fillStyle = "#181818";
          c.font = "11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
          c.textAlign = "left";
          c.fillText(`y_bar = ${sec.yBar.toFixed(1)} mm (from bottom)`, 18, H - 38);
          c.fillText(`I_NA  = ${(sec.I / 1e6).toFixed(2)} × 10^6 mm^4`, 18, H - 20);
        }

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

          if (!sec.isTSection) {
            const wPx = sec.b * pxScale;
            c.fillRect(secCenterX - wPx / 2, secTopY, wPx, beamH);
            c.strokeRect(secCenterX - wPx / 2, secTopY, wPx, beamH);
          } else {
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
          }

          // Neutral axis dashed line across cross-section & stress plot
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

          // Stress vertical zero baseline
          c.strokeStyle = "#999999";
          c.lineWidth = 1;
          c.beginPath();
          c.moveTo(axisX, secTopY - 8);
          c.lineTo(axisX, secBottomY + 8);
          c.stroke();

          // Dynamic stress scale against a 70 MPa reference (caps cleanly if extreme)
          const maxBar = Math.min(48, rightWidth * 0.21);
          const refStress = 70;
          const peakAbs = Math.max(Math.abs(sigmaTop), Math.abs(sigmaBot));
          const pxPerMPa = peakAbs > refStress ? maxBar / peakAbs : maxBar / refStress;

          const xTop = axisX + sigmaTop * pxPerMPa;
          const xBot = axisX + sigmaBot * pxPerMPa;

          // Draw top-to-NA and NA-to-bottom stress envelope colored by compression (red) / tension (blue)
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

          // Dynamic stress arrows along height (red = compression, blue = tension)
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
        } else {
          c.fillStyle = "#181818";
          c.font = "11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
          c.textAlign = "left";
          c.fillText(`y_bar = ${sec.yBar.toFixed(1)} mm`, 18, H - 72);
          c.fillText(`I_NA  = ${(sec.I / 1e6).toFixed(2)} × 10^6 mm^4`, 18, H - 54);
          c.fillText(`σ_top = ${sigmaTop >= 0 ? "+" : ""}${sigmaTop.toFixed(1)} MPa`, 18, H - 36);
          c.fillText(`σ_bot = ${sigmaBot >= 0 ? "+" : ""}${sigmaBot.toFixed(1)} MPa`, 18, H - 18);
        }
      }

      stage.onResize(render);
      ctx.onUpdate(render);
      render();
    }
  });
})();
