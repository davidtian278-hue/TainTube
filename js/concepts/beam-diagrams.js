(function () {
  const span = 4;
  const inset = 43;
  const beamY = 133;
  const ink = "#252525", blue = "#28649c", muted = "#666";
  const red = "#a6322b", loadScale = 4;
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const round = value => Math.round(value * 10) / 10;
  const initialState = () => ({ C: 1, D: 3, loadC: 8, loadD: 0, start: 2, end: 3.5, startW: 4, endW: 4 });

  function snappedIntensity(value, other) {
    if (value <= 0.35) return 0;
    if (Math.abs(value - other) <= 0.35) return other;
    return clamp(Math.round(value * 2) / 2, 0, 10);
  }

  function path(c, points, stroke, width = 1, fill) {
    c.beginPath();
    c.moveTo(...points[0]);
    for (const point of points.slice(1)) c.lineTo(...point);
    if (fill) {
      c.closePath();
      c.fillStyle = fill;
      c.fill();
    }
    c.strokeStyle = stroke;
    c.lineWidth = width;
    c.stroke();
  }

  function label(c, x, y, value, align = "center", color = ink) {
    c.font = window.ConceptFramework.canvasFont(13);
    c.textAlign = align;
    c.fillStyle = color;
    c.fillText(value, x, y);
  }

  function support(c, x, roller) {
    path(c, [[x, beamY], [x - 8, beamY + 13], [x + 8, beamY + 13]], ink, 1, "white");
    if (roller) {
      for (const dx of [-4, 4]) {
        c.beginPath();
        c.arc(x + dx, beamY + 16, 2.5, 0, 2 * Math.PI);
        c.stroke();
      }
    }
    const base = beamY + (roller ? 20 : 15);
    path(c, [[x - 12, base], [x + 12, base]], ink);
  }

  function arrow(c, x, top, color, weight) {
    path(c, [[x, top], [x, beamY - 5]], color, weight);
    path(c, [[x - 4, beamY - 11], [x, beamY - 4], [x + 4, beamY - 11]], color, 1, color);
  }

  function reaction(c, x, name, value, roller) {
    const tip = beamY + (roller ? 23 : 18);
    if (value > 0) {
      path(c, [[x, 178], [x, tip]], red, 1.4);
      path(c, [[x - 3, tip + 6], [x, tip], [x + 3, tip + 6]], red, 1, red);
    }
    label(c, x + (roller ? -9 : 9), 175, name + " = " + value.toFixed(1) + " kN", roller ? "right" : "left", red);
  }

  function plotAxes(c, pixel, stops, top, zero, bottom) {
    const left = pixel(0), right = pixel(span);
    path(c, [[left, bottom], [left, top]], ink);
    path(c, [[left - 3, top + 6], [left, top], [left + 3, top + 6]], ink, 1, ink);
    path(c, [[left - 4, zero], [right + 8, zero]], ink);
    path(c, [[right + 3, zero - 3], [right + 9, zero], [right + 3, zero + 3]], ink, 1, ink);
    label(c, right + 12, zero + 4, "x (m)", "left");
    let previousLabel = -Infinity;
    for (const stop of stops) {
      const x = pixel(stop);
      path(c, [[x, zero - 3], [x, zero + 3]], ink);
      if (stop === 0 || stop === span || (x - previousLabel >= 22 && right - x >= 22)) {
        label(c, x, bottom + 14, String(stop));
        previousLabel = x;
      }
    }
  }

  function solve(loads, start, end, startW, endW) {
    const length = end - start;
    const rate = (endW - startW) / length;
    const forceOver = s => s * (startW + rate * s / 2);
    const firstMomentOver = s => s * s * (startW / 2 + rate * s / 3);
    const distributed = forceOver(length);
    const total = loads.reduce((sum, load) => sum + load.force, distributed);
    const B = loads.reduce((sum, load) => sum + load.force * load.at, distributed * start + firstMomentOver(length)) / span;
    const A = total - B;
    const stops = [...new Set([0, span, start, end, ...loads.map(load => load.at)])].sort((a, b) => a - b);
    const shear = [[0, 0]], moment = [[0, 0]];
    let peak = 0, peakAt = 0;
    const loadedLength = x => clamp(x - start, 0, length);
    function momentAt(x) {
      const s = loadedLength(x);
      return loads.reduce((m, load) => m - load.force * Math.max(0, x - load.at), A * x)
        - forceOver(s) * (x - start) + firstMomentOver(s);
    }
    for (let i = 1; i < stops.length; i++) {
      const a = stops[i - 1], b = stops[i];
      const leftForce = loads.reduce((v, load) => v - (load.at <= a ? load.force : 0), A);
      const shearAt = x => leftForce - forceOver(loadedLength(x));
      const va = shearAt(a), vb = shearAt(b);
      shear.push([a, va]);
      let candidate = va > 0 ? b : a;
      if (va > 0 && vb < 0) {
        let lo = a, hi = b;
        for (let step = 0; step < 28; step++) {
          const mid = (lo + hi) / 2;
          if (shearAt(mid) > 0) lo = mid;
          else hi = mid;
        }
        candidate = (lo + hi) / 2;
      }
      const value = momentAt(candidate);
      if (value > peak) {
        peak = value;
        peakAt = candidate;
      }
      const steps = distributed && a >= start && b <= end ? Math.ceil((b - a) * 24) : 1;
      for (let j = 1; j <= steps; j++) {
        const x = a + (b - a) * j / steps;
        shear.push([x, shearAt(x)]);
        moment.push([x, momentAt(x)]);
      }
    }
    shear.push([span, 0]);
    moment[moment.length - 1] = [span, 0];
    return { A, B, shear, moment, peak, peakAt };
  }

  function button(name, className) {
    const el = document.createElement("button");
    el.type = "button";
    el.textContent = name;
    el.className = className;
    return el;
  }

  function dragHandle(handle, unitsPerPixel, move) {
    let drag;
    handle.addEventListener("pointerdown", event => {
      if (!event.isPrimary || event.button !== 0) return;
      drag = { x: event.clientX, y: event.clientY, update: move() };
      handle.setPointerCapture(event.pointerId);
    });
    handle.addEventListener("pointermove", event => {
      if (drag && handle.hasPointerCapture(event.pointerId)) {
        drag.update((event.clientX - drag.x) * unitsPerPixel(), (drag.y - event.clientY) / loadScale);
      }
    });
    handle.addEventListener("lostpointercapture", () => { drag = undefined; });
    handle.addEventListener("keydown", event => {
      const directions = { ArrowLeft: [-0.1, 0], ArrowRight: [0.1, 0], ArrowUp: [0, 0.5], ArrowDown: [0, -0.5] };
      const delta = directions[event.key];
      if (delta) {
        event.preventDefault();
        move()(...delta);
      }
    });
  }

  window.ConceptFramework.register({
    id: "shear-bending-moment-diagrams", subject: "Statics", topic: "Beam Diagrams",
    title: "Shear Force & Bending Moment Diagrams", category: "engineering", status: "interactive",
    worksheet: "assets/worksheets/statics-6-2-practice-worksheet.pdf",
    summary: "A point load makes a jump in the shear diagram. A uniform load makes a straight slope, while a load that tapers makes the shear curve. The slope of the moment diagram equals the shear.",
    formula: "\\frac{dV}{dx}=-w \\qquad \\frac{dM}{dx}=V",
    formulaText: "dV/dx = −w     dM/dx = V",
    notes: ["To find the support reactions, you can replace the distributed load with one force. The force equals the area under the load and acts at the center of that area. For a triangle, that point is one third of the loaded length from the taller end."],
    mount(ctx) {
      let state = initialState();
      const stage = ctx.createCanvas(482);
      stage.canvas.setAttribute("role", "img");
      ctx.stage.classList.add("beam-diagram-stage");
      ctx.onCleanup(() => ctx.stage.classList.remove("beam-diagram-stage"));

      const tools = document.createElement("div");
      tools.className = "beam-diagram-tools";
      const reset = button("Reset loads", "segmented-btn");
      const hint = document.createElement("p");
      hint.textContent = "Drag the center grip to move the load. Drag the corners sideways to resize it or up and down to change its shape.";
      const options = document.createElement("div");
      options.className = "beam-diagram-inputs";
      const inputs = {};
      for (const [key, title, max, step] of [
        ["loadC", "Load C (kN)", 20, 1], ["loadD", "Load D (kN)", 20, 1],
        ["startW", "Left end (kN/m)", 10, 0.5], ["endW", "Right end (kN/m)", 10, 0.5]
      ]) {
        const field = document.createElement("label");
        field.textContent = title;
        const input = document.createElement("input");
        input.type = "number";
        input.min = 0;
        input.max = max;
        input.step = step;
        input.addEventListener("input", () => {
          const value = input.valueAsNumber;
          if (value >= 0 && value <= max) {
            state[key] = value;
            render();
          }
        });
        input.addEventListener("change", sync);
        field.append(input);
        options.append(field);
        inputs[key] = input;
      }
      tools.append(reset, options, hint);
      const plot = document.createElement("div");
      plot.className = "beam-diagram-plot";
      plot.append(stage.canvas);
      ctx.stage.append(tools, plot);

      function position(key, dx, base) {
        if (key === "C") state.C = clamp(round(base.C + dx), 0, round(state.D - 0.2));
        if (key === "D") state.D = clamp(round(base.D + dx), round(state.C + 0.2), span);
        if (key === "start") state.start = clamp(round(base.start + dx), 0, round(state.end - 0.2));
        if (key === "end") state.end = clamp(round(base.end + dx), round(state.start + 0.2), span);
      }

      const handles = {};
      for (const [key, title] of [["C", "C"], ["D", "D"], ["start", "◀"], ["body", "↔"], ["end", "▶"]]) {
        const handle = button(title, "beam-load-handle");
        handle.dataset.load = key;
        plot.append(handle);
        handles[key] = handle;
        dragHandle(handle, () => span / Math.max(1, stage.width - 2 * inset), () => {
          const base = { ...state };
          return (dx, dy) => {
            if (key === "body") {
              const shift = clamp(round(dx), -base.start, span - base.end);
              state.start = round(base.start + shift);
              state.end = round(base.end + shift);
              if (base.startW > 0 && base.endW > 0 && base.startW !== base.endW) {
                const delta = clamp(Math.round(dy * 2) / 2, -Math.min(base.startW, base.endW), 10 - Math.max(base.startW, base.endW));
                state.startW = base.startW + delta;
                state.endW = base.endW + delta;
              }
            } else {
              position(key, dx, base);
              if (key === "start") state.startW = dy ? snappedIntensity(base.startW + dy, base.endW) : base.startW;
              if (key === "end") state.endW = dy ? snappedIntensity(base.endW + dy, base.startW) : base.endW;
            }
            if (key === "body" || key === "start" || key === "end") {
              inputs.startW.value = state.startW;
              inputs.endW.value = state.endW;
              if (state.startW === 0 && state.endW === 0 && document.activeElement === handle) {
                (key === "end" ? inputs.endW : inputs.startW).focus();
              }
            }
            render();
          };
        });
      }

      function sync() {
        for (const [key, input] of Object.entries(inputs)) input.value = state[key];
        render();
      }
      reset.addEventListener("click", () => {
        state = initialState();
        sync();
      });

      function render() {
        const c = stage.ctx, right = stage.width - inset;
        const pixel = x => inset + (right - inset) * x / span;
        const { start, end, startW, endW } = state;
        const active = startW > 0 || endW > 0;
        const shape = startW === endW ? "Uniform" : startW === 0 || endW === 0 ? "Triangular" : "Trapezoidal";
        const loads = ["C", "D"].map(key => ({ key, at: state[key], force: state["load" + key] }));
        const result = solve(loads, start, end, startW, endW);
        const { A, B, shear, moment, peak, peakAt } = result;
        const shearZero = 254, momentZero = 409;
        const tip = beamY - 4;
        const topAt = t => tip - loadScale * (startW * (1 - t) + endW * t);
        c.clearRect(0, 0, stage.width, stage.height);
        if (active) {
          const count = Math.max(1, Math.ceil((pixel(end) - pixel(start)) / 23));
          const first = pixel(start), last = pixel(end);
          path(c, [[(first + last) / 2, 62], [(first + last) / 2, topAt(0.5)]], red);
          path(c, [[first, topAt(0)], [last, topAt(1)]], red);
          for (let i = 0; i <= count; i++) {
            const t = i / count, x = first + (last - first) * t, top = topAt(t);
            if (tip - top >= 9) arrow(c, x, top, red, 1);
            else if (top < tip) path(c, [[x, top], [x, tip]], red);
          }
          for (const [key, at, top] of [["start", start, topAt(0)], ["body", (start + end) / 2, 62], ["end", end, topAt(1)]]) {
            const handle = handles[key];
            handle.style.left = (pixel(at) + (key === "start" ? -7 : key === "end" ? 7 : 0)) + "px";
            handle.style.top = top + "px";
            if (key === "body") handle.style.cursor = shape === "Trapezoidal" ? "" : "ew-resize";
            handle.setAttribute("aria-label", key === "body"
              ? "Move " + shape.toLowerCase() + " load, " + start + " to " + end + " m"
              : "Distributed load " + key + ", " + at + " m from A, " + (key === "start" ? startW : endW) + " kN/m");
          }
        }
        for (const key of ["start", "body", "end"]) handles[key].hidden = !active;
        for (const { key, at, force } of loads) {
          const x = pixel(at), handle = handles[key];
          handle.hidden = force === 0;
          const handleY = key === "D" ? 35 : 13;
          handle.style.left = clamp(x, 38, stage.width - 38) + "px";
          handle.style.top = handleY + "px";
          handle.textContent = key + " · " + force + " kN";
          handle.setAttribute("aria-label", "Move point load " + key + ", " + at + " m from A");
          if (force) arrow(c, x, handleY + 12, red, 1.5);
        }

        path(c, [[inset, beamY], [right, beamY]], ink, 5);
        support(c, inset, false);
        support(c, right, true);
        reaction(c, inset, "Aᵧ", A, false);
        reaction(c, right, "Bᵧ", B, true);

        c.setLineDash([3, 4]);
        const guides = new Set([...loads.filter(load => load.force).map(load => load.at), ...(active ? [start, end] : [])]);
        const ticks = [...new Set([0, ...guides, span])].sort((a, b) => a - b);
        for (const at of guides) {
          if (at > 0 && at < span) {
            path(c, [[pixel(at), 212], [pixel(at), 306]], "#aaa");
            path(c, [[pixel(at), 344], [pixel(at), 461]], "#aaa");
          }
        }
        path(c, [[right, 212], [right, 306]], "#aaa");
        path(c, [[right, 344], [right, 461]], "#aaa");
        c.setLineDash([]);

        const ordinates = shear.map(point => point[1]);
        const high = Math.max(...ordinates), low = Math.min(...ordinates);
        const shearScale = 39 / Math.max(12, high, -low);
        label(c, inset, 202, "V (kN)", "left");
        label(c, right, 202, low.toFixed(1) + " to " + high.toFixed(1), "right", blue);
        path(c, shear.map(([x, value]) => [pixel(x), shearZero - value * shearScale]), blue, 1.4, "#e0edf688");
        plotAxes(c, pixel, ticks, 212, shearZero, 306);

        label(c, inset, 337, "M (kN·m)", "left");
        label(c, right, 337, "Peak " + peak.toFixed(1), "right", blue);
        const momentScale = 62 / Math.max(12, peak);
        path(c, moment.map(([x, value]) => [pixel(x), momentZero - value * momentScale]), blue, 1.5, "#e0edf688");
        plotAxes(c, pixel, ticks, 344, momentZero, 461);
        if (peak > 0) {
          c.beginPath();
          c.arc(pixel(peakAt), momentZero - peak * momentScale, 3, 0, 2 * Math.PI);
          c.fillStyle = blue;
          c.fill();
        }

        stage.canvas.setAttribute("aria-label",
          "4 m beam. " + loads.map(({ key, at, force }) => key + ": " + force + " kN at " + at + " m.").join(" ") +
          (active ? " " + shape + " load from " + start + " to " + end + " m, left " + startW + " kN/m and right " + endW + " kN/m." : "") +
          " Reactions A " + A.toFixed(1) + " kN and B " + B.toFixed(1) + " kN. Peak moment " + peak.toFixed(1) + " kN·m.");
      }

      stage.onResize(render);
      sync();
    }
  });
})();
