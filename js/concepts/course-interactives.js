(function () {
  const { register } = window.ConceptFramework;
  const ink = "#252525", blue = "#28649c", grid = "#d6d6d6";

  function path(c, points, color, weight = 1, fill) {
    c.beginPath();
    c.moveTo(...points[0]);
    for (const point of points.slice(1)) c.lineTo(...point);
    if (fill) {
      c.closePath();
      c.fillStyle = fill;
      c.fill();
    }
    c.strokeStyle = color;
    c.lineWidth = weight;
    c.stroke();
  }

  function text(c, label, x, y, align = "left") {
    c.font = "13px system-ui, sans-serif";
    c.textAlign = align;
    c.fillStyle = ink;
    c.fillText(label, x, y);
  }

  function graph(c, width, xMin, xMax, yMax, xName, yName) {
    const x = value => 44 + (width - 68) * (value - xMin) / (xMax - xMin);
    const y = value => 204 - 166 * value / yMax;
    text(c, yName, 44, 22);
    text(c, xName, width - 24, 247, "right");
    for (const tick of [0, yMax / 2, yMax]) {
      path(c, [[x(xMin), y(tick)], [x(xMax), y(tick)]], grid);
      text(c, String(tick), x(xMin) - 8, y(tick) + 4, "right");
    }
    for (const tick of [xMin, (xMin + xMax) / 2, xMax]) {
      text(c, String(tick), x(tick), 224, "center");
    }
    path(c, [[x(xMin), y(yMax)], [x(xMin), y(0)], [x(xMax), y(0)]], ink);
    return { x, y };
  }

  function sample(from, to, fn) {
    return Array.from({ length: 61 }, (_, index) => fn(from + (to - from) * index / 60));
  }

  function mountChart(ctx, draw) {
    const stage = ctx.createCanvas(286);
    stage.canvas.setAttribute("role", "img");
    function render() {
      stage.ctx.clearRect(0, 0, stage.width, stage.height);
      if (stage.width < 100) return;
      const label = draw(stage.ctx, stage.width, ctx.state);
      stage.canvas.setAttribute("aria-label", label);
    }
    stage.onResize(render);
    ctx.onUpdate(render);
    render();
  }

  register({
    id: "exponential-growth-decay", subject: "Differential Equations", topic: "First-Order Equations",
    title: "Exponential Growth & Decay", category: "mathematics", status: "interactive",
    summary: "When the rate of change is proportional to the current value, the result is exponential growth or decay. The starting value sets where the curve begins, and the sign of k tells you whether it rises or falls.",
    formula: "\\frac{dy}{dt}=ky \\qquad y(t)=y_0e^{kt}",
    formulaText: "dy/dt = ky   ·   y(t) = y₀ exp(kt)",
    controls: [
      { id: "rate", label: "Rate constant (k)", type: "range", min: -0.5, max: 0.5, step: 0.05, value: -0.3 },
      { id: "initial", label: "Starting value (y₀)", type: "range", min: 0, max: 2, step: 0.1, value: 1.5 }
    ],
    notes: ["When k = 0, the rate of change is zero and the curve stays flat. If y starts at zero, it stays there for any value of k."],
    mount(ctx) {
      mountChart(ctx, (c, width, { rate, initial }) => {
        const end = initial * Math.exp(rate * 5);
        const maxY = Math.max(2, Math.ceil(Math.max(initial, end) / 2) * 2);
        const { x, y } = graph(c, width, 0, 5, maxY, "Time t", "Solution y(t)");
        path(c, sample(0, 5, t => [x(t), y(initial * Math.exp(rate * t))]), blue, 2.5);
        const readout = "y(0) = " + initial.toFixed(1) + "   ·   y(5) = " + end.toFixed(2);
        text(c, readout, 44, 268);
        return "Exponential solution for k = " + rate + ". " + readout;
      });
    }
  });

  register({
    id: "isothermal-ideal-gas", subject: "Thermodynamics", topic: "Ideal Gases",
    title: "Isothermal Expansion & Compression", category: "engineering", status: "interactive",
    summary: "An ideal gas at constant temperature has higher pressure in a smaller volume. On a pressure–volume diagram, the shaded area shows the size of the work. The sign depends on whether the gas expands or compresses.",
    formula: "PV=nRT \\qquad W_{\\mathrm{by}}=nRT\\ln\\!\\left(\\frac{V_f}{V_i}\\right)",
    formulaText: "PV = nRT   ·   Work by the gas = nRT ln(Vf/Vi)",
    controls: [
      { id: "final-volume", label: "Final volume", type: "range", min: 0.5, max: 5, step: 0.1, value: 3.5, unit: "L" }
    ],
    notes: ["The starting volume is 2 L and the starting pressure is 50 kPa. The model assumes a reversible process. Work by the gas is positive during expansion and negative during compression."],
    mount(ctx) {
      mountChart(ctx, (c, width, state) => {
        const end = state["final-volume"], start = 2;
        const { x, y } = graph(c, width, 0.5, 5, 200, "Volume (L)", "Pressure (kPa)");
        const points = (from, to) => sample(from, to, volume => [x(volume), y(100 / volume)]);
        path(c, [...points(start, end), [x(end), y(0)], [x(start), y(0)]], "transparent", 1, "#e0edf6");
        path(c, points(0.5, 5), "#909090");
        path(c, points(start, end), blue, 2.5);
        for (const volume of [start, end]) {
          c.beginPath();
          c.arc(x(volume), y(100 / volume), 3.5, 0, 2 * Math.PI);
          c.fillStyle = blue;
          c.fill();
        }
        const work = 100 * Math.log(end / start);
        const readout = "Final pressure " + (100 / end).toFixed(1) + " kPa   ·   Work " + work.toFixed(1) + " J";
        text(c, readout, 44, 268);
        return "Isothermal process from 2 liters to " + end + " liters. " + readout;
      });
    }
  });

  register({
    id: "matrix-transformations-2d", subject: "Linear Algebra", topic: "Linear Transformations",
    title: "2D Matrix Transformations", category: "mathematics", status: "interactive",
    summary: "A matrix moves the two basis vectors and changes the shape of the unit square. The resulting parallelogram has area equal to the absolute value of the determinant.",
    formula: "A=\\begin{bmatrix}a & b\\\\c & d\\end{bmatrix} \\qquad \\det(A)=ad-bc",
    formulaText: "A = [[a, b], [c, d]]   ·   det(A) = ad − bc",
    controls: [
      { id: "a", label: "a · First column, x", type: "range", min: -2, max: 2, step: 0.25, value: 1 },
      { id: "c", label: "c · First column, y", type: "range", min: -2, max: 2, step: 0.25, value: 0.5 },
      { id: "b", label: "b · Second column, x", type: "range", min: -2, max: 2, step: 0.25, value: 0.75 },
      { id: "d", label: "d · Second column, y", type: "range", min: -2, max: 2, step: 0.25, value: 1 }
    ],
    notes: ["The dashed square has area 1 before the transformation. A zero determinant collapses the square to a line or point. A negative determinant flips its orientation."],
    mount(ctx) {
      mountChart(ctx, (canvas, width, { a, b, c, d }) => {
        const scale = Math.min(24, (width - 28) / 9), center = width / 2;
        const point = ([x, y]) => [center + x * scale, 117 - y * scale];
        for (let tick = -4; tick <= 4; tick++) {
          path(canvas, [point([tick, -4.5]), point([tick, 4.5])], tick ? grid : ink);
          path(canvas, [point([-4.5, tick]), point([4.5, tick])], tick ? grid : ink);
        }
        canvas.setLineDash([4, 3]);
        path(canvas, [[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]].map(point), ink, 1.5);
        canvas.setLineDash([]);
        path(canvas, [[0, 0], [a, c], [a + b, c + d], [b, d]].map(point), blue, 2.2, "#28649c25");
        text(canvas, "Original square", center - 8, 242, "right");
        text(canvas, "→  Transformed shape", center, 242);
        const determinant = a * d - b * c;
        const readout = "Determinant " + determinant.toFixed(2) + "   ·   Area " + Math.abs(determinant).toFixed(2);
        text(canvas, readout, center, 268, "center");
        return "The basis vectors map to (" + a + ", " + c + ") and (" + b + ", " + d + "). " + readout;
      });
    }
  });
})();
