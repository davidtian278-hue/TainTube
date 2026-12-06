(function () {
  const span = 6;
  const ink = "#252525", blue = "#28649c", muted = "#666";

  function path(c, points, stroke, width = 1, fill) {
    c.beginPath();
    points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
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
    c.font = "13px system-ui, sans-serif";
    c.textAlign = align;
    c.fillStyle = color;
    c.fillText(value, x, y);
  }

  function support(c, x, roller) {
    path(c, [[x, 69], [x - 8, 82], [x + 8, 82]], ink, 1, "white");
    if (roller) {
      for (const dx of [-4, 4]) {
        c.beginPath();
        c.arc(x + dx, 85, 2.5, 0, 2 * Math.PI);
        c.stroke();
      }
    }
    const y = roller ? 89 : 84;
    path(c, [[x - 12, y], [x + 12, y]], ink);
  }

  window.ConceptFramework.register({
    id: "shear-bending-moment-diagrams", subject: "Statics", topic: "Beam Diagrams",
    title: "Shear Force & Bending Moment Diagrams", category: "engineering", status: "interactive",
    summary: "A point load makes shear jump. A uniform distributed load makes shear change at a constant rate along the loaded length. Since shear is the slope of the moment diagram, the moment curves along that length and peaks where shear changes from positive to negative.",
    formula: "\\frac{dV}{dx}=-w \\qquad \\frac{dM}{dx}=V",
    formulaText: "dV/dx = −w     dM/dx = V",
    controls: [
      { id: "load", label: "Downward point load (P)", type: "range", min: 0, max: 20, step: 1, value: 12, unit: "kN" },
      { id: "position", label: "Distance from A (a)", type: "range", min: 0, max: span, step: 0.1, value: 2, unit: "m" },
      { id: "intensity", label: "Uniform downward load (w)", type: "range", min: 0, max: 10, step: 0.5, value: 0, unit: "kN/m" },
      { id: "edge1", label: "Distributed load · endpoint 1 from A", type: "range", min: 0, max: span, step: 0.1, value: 0, unit: "m" },
      { id: "edge2", label: "Distributed load · endpoint 2 from A", type: "range", min: 0, max: span, step: 0.1, value: 6, unit: "m" }
    ],
    notes: ["The beam spans 6 m between a pin at A and a roller at B. Both reactions act upward under a downward load. For the support reactions, a uniform load is equivalent to one force at the midpoint of the loaded length. Its magnitude is the intensity times that length."],
    mount(ctx) {
      const stage = ctx.createCanvas(391);
      stage.canvas.setAttribute("role", "img");
      function render() {
        const c = stage.ctx, w = stage.width;
        const { load, position, intensity, edge1, edge2 } = ctx.state;
        const start = Math.min(edge1, edge2), end = Math.max(edge1, edge2);
        const distributed = intensity * (end - start);
        const B = (load * position + distributed * (start + end) / 2) / span;
        const A = load + distributed - B;
        const left = 26, right = w - 26;
        const pixel = x => left + (right - left) * x / span;
        const x = pixel(position);
        const shearZero = 201, momentZero = 348;
        const stops = [...new Set([0, start, position, end, span])].sort((a, b) => a - b);
        const shearPoints = [[0, 0]], momentPoints = [[0, 0]];
        let peak = 0, peakAt = 0;
        function momentAt(s) {
          const length = Math.max(0, Math.min(s, end) - start);
          return A * s - load * Math.max(0, s - position) - intensity * length * (s - start - length / 2);
        }
        for (let i = 1; i < stops.length; i++) {
          const a = stops[i - 1], b = stops[i];
          const va = A - (a >= position ? load : 0) - intensity * Math.max(0, Math.min(a, end) - start);
          const slope = a >= start && b <= end ? -intensity : 0;
          const vb = va + slope * (b - a);
          shearPoints.push([a, va], [b, vb]);
          const candidate = va > 0 && vb < 0 ? a - va / slope : (va > 0 ? b : a);
          const value = momentAt(candidate);
          if (value > peak) { peak = value; peakAt = candidate; }
          const steps = slope ? Math.ceil((b - a) * 8) : 1;
          for (let j = 1; j <= steps; j++) {
            const s = a + (b - a) * j / steps;
            momentPoints.push([s, momentAt(s)]);
          }
        }
        shearPoints.push([span, 0]);
        c.clearRect(0, 0, w, stage.height);
        if (distributed) {
          const first = pixel(start), last = pixel(end);
          path(c, [[first, 41], [last, 41]], blue, 1.4);
          const count = Math.max(1, Math.ceil((last - first) / 25));
          for (let j = 0; j <= count; j++) {
            const at = first + (last - first) * j / count;
            path(c, [[at, 41], [at, 62]], blue);
            path(c, [[at - 3, 56], [at, 62], [at + 3, 56]], blue);
          }
          label(c, Math.max(45, Math.min(w - 45, (first + last) / 2)), 36, intensity + " kN/m", "center", blue);
        }
        if (load) {
          label(c, Math.max(42, Math.min(w - 42, x)), 17, load + " kN");
          path(c, [[x, 21], [x, 61]], ink, 2);
          path(c, [[x - 4, 54], [x, 62], [x + 4, 54]], ink, 1, ink);
        }
        path(c, [[left, 66], [right, 66]], ink, 5);
        support(c, left, false);
        support(c, right, true);
        label(c, left - 10, 109, "A   ↑ " + A.toFixed(1) + " kN", "left");
        label(c, right + 10, 109, "↑ " + B.toFixed(1) + " kN   B", "right");
        c.setLineDash([3, 4]);
        for (const at of stops) {
          if (at > 0 && at < span && ((distributed && (at === start || at === end)) || (load && at === position))) {
            path(c, [[pixel(at), 151], [pixel(at), momentZero]], "#ddd");
          }
        }
        c.setLineDash([]);
        const ordinates = shearPoints.map(point => point[1]);
        const high = Math.max(...ordinates), low = Math.min(...ordinates);
        const shearScale = 42 / Math.max(20, high, -low);
        label(c, left, 142, "Shear V (kN)", "left");
        label(c, right, 142, low.toFixed(1) + " to " + high.toFixed(1), "right", blue);
        path(c, shearPoints.map(([s, v]) => [pixel(s), shearZero - v * shearScale]), blue, 1.4, "#e0edf6");
        path(c, [[left, shearZero], [right, shearZero]], muted);
        label(c, left, 270, "Moment M (kN·m)", "left");
        label(c, right, 270, "Peak " + peak.toFixed(1), "right", blue);
        const momentScale = 62 / Math.max(30, peak);
        path(c, momentPoints.map(([s, m]) => [pixel(s), momentZero - m * momentScale]), blue, 1.5, "#e0edf6");
        if (peak > 0) {
          c.beginPath();
          c.arc(pixel(peakAt), momentZero - peak * momentScale, 3, 0, 2 * Math.PI);
          c.fillStyle = blue;
          c.fill();
        }
        label(c, left, 373, "0 m", "left", muted);
        label(c, right, 373, "6 m", "right", muted);
        stage.canvas.setAttribute("aria-label", load + " kN at " + position + " m. Uniform load " + intensity + " kN/m between " + start + " and " + end + " m. Reactions A " + A.toFixed(1) + " kN and B " + B.toFixed(1) + " kN. Peak moment " + peak.toFixed(1) + " kN·m.");
      }
      stage.onResize(render);
      ctx.onUpdate(render);
      render();
    }
  });
})();
