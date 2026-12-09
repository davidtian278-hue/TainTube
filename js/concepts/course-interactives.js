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
    c.font = window.ConceptFramework.canvasFont(13);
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

  function mountChart(ctx, draw, height = 286) {
    const stage = ctx.createCanvas(height);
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

  const tankCapacity = 200;
  const tankMinutes = 30;
  const maxConcentration = 50;

  function mixtureAt(state, time) {
    const { initialVolume, initialSalt, inflow, outflow, inletSalt } = state;
    const netFlow = inflow - outflow;
    const volume = Math.max(0, Math.min(tankCapacity, initialVolume + netFlow * time));
    if (volume === 0) return { volume, concentration: null };
    if (initialVolume === 0) return { volume, concentration: inletSalt };
    if (inflow === 0) return { volume, concentration: initialSalt };

    // The difference from the inlet concentration decays at rate inflow / volume.
    // At capacity, overflow keeps the volume constant.
    const changingTime = netFlow > 0 ? Math.min(time, (tankCapacity - initialVolume) / netFlow) : time;
    const dilution = netFlow === 0 ? time / initialVolume
      : Math.log1p(netFlow * changingTime / initialVolume) / netFlow
        + (time - changingTime) / tankCapacity;
    const concentration = inletSalt + (initialSalt - inletSalt) * Math.exp(-inflow * dilution);
    return { volume, concentration };
  }

  function drawTank(c, width, { volume, concentration }, inflow, outflow) {
    const center = width / 2;
    const left = center - 54, right = center + 54;
    const top = 52, base = 200;
    const surface = base - (base - top) * volume / tankCapacity;
    text(c, "Mixing tank", center, 22, "center");
    c.fillStyle = "#dbeaf6";
    c.fillRect(left, surface, right - left, base - surface);
    if (volume > 0) path(c, [[left, surface], [right, surface]], blue, 2);
    path(c, [[left, top], [left, base], [right, base], [right, top]], ink, 1.5);
    path(c, [[left - 12, 36], [center, 36], [center, 45]], ink, 1.5);
    if (inflow) {
      path(c, [[center, 45], [center, Math.max(52, surface)]], blue, 1 + inflow / 8);
    }
    path(c, [[right, base - 7], [right + 17, base - 7], [right + 17, base + 9]], ink, 1.5);
    if (outflow) path(c, [[right + 17, base + 9], [right + 17, base + 23]], blue, 1 + outflow / 8);
    if (concentration !== null) text(c, concentration.toFixed(1) + " g/L", center, 227, "center");
    text(c, "In " + inflow.toFixed(1) + " L/min  ·  Out " + outflow.toFixed(1) + " L/min", center, 246, "center");
  }

  register({
    id: "filling-and-draining-tank", subject: "Differential Equations", topic: "Applications & Numerical Methods",
    title: "Water Tank & Salt Mixing", category: "mathematics", status: "interactive",
    summary: "The tank fills or drains depending on which flow is larger. Salt comes in with the incoming water, mixes throughout the tank, and leaves at the tank’s current concentration. The volume can stay the same while the concentration changes.",
    formula: "\\begin{gathered}\\frac{dV}{dt}=Q_{\\rm in}-Q_{\\rm out}\\\\[4pt]\\frac{dS}{dt}=Q_{\\rm in}C_{\\rm in}-Q_{\\rm out}\\frac{S}{V}\\end{gathered}",
    formulaText: "dV/dt = inflow − outflow. dS/dt = inflow × inlet concentration − outflow × tank concentration.",
    controls: [
      { id: "initialVolume", label: "Starting volume", type: "range", min: 0, max: tankCapacity, step: 5, value: 100, unit: "L" },
      { id: "inflow", label: "Inflow", type: "range", min: 0, max: 12, step: 1, value: 6, unit: "L/min" },
      { id: "outflow", label: "Outflow", type: "range", min: 0, max: 12, step: 1, value: 4, unit: "L/min" },
      { id: "initialSalt", label: "Starting salt concentration", type: "range", min: 0, max: maxConcentration, step: 1, value: 20, unit: "g/L" },
      { id: "inletSalt", label: "Incoming salt concentration", type: "range", min: 0, max: maxConcentration, step: 1, value: 0, unit: "g/L" },
      { id: "tank-plot", label: "Show on graph", type: "select", value: "volume", options: [
        { value: "volume", label: "Volume" }, { value: "salt", label: "Salt concentration" }
      ] },
      { id: "tank-time", label: "Time", type: "range", min: 0, max: tankMinutes, step: 0.5, value: 8, unit: "min" }
    ],
    notes: [
      "V is the volume in liters and S is the amount of salt in grams. Dividing S by V gives the tank’s concentration in grams per liter. The model assumes the salt mixes immediately.",
      "The tank holds up to 200 L. Extra water spills over at the tank’s concentration and counts toward the total outflow in the equations. Once the tank is empty, there’s no tank concentration to plot."
    ],
    mount(ctx) {
      const stackBelow = 540;
      mountChart(ctx, (c, width, state) => {
        const { inflow, outflow } = state;
        const time = state["tank-time"];
        const current = mixtureAt(state, time);
        const drain = current.volume === 0 ? Math.min(inflow, outflow) : outflow;
        const showSalt = state["tank-plot"] === "salt";
        const stacked = width < stackBelow;
        const tankWidth = stacked ? width : Math.min(255, width * 0.36);
        drawTank(c, tankWidth, current, inflow, drain);
        c.save();
        c.translate(stacked ? 0 : tankWidth, stacked ? 256 : 0);
        const { x, y } = graph(c, stacked ? width : width - tankWidth, 0, tankMinutes,
          showSalt ? maxConcentration : tankCapacity, "Time (min)", showSalt ? "Salt concentration (g/L)" : "Water volume (L)");
        const selectValue = mix => showSalt ? mix.concentration : mix.volume;
        const curve = sample(0, tankMinutes, t => [t, selectValue(mixtureAt(state, t))])
          .filter(([, value]) => value !== null).map(([t, value]) => [x(t), y(value)]);
        if (curve.length > 1) path(c, curve, blue, 2);
        const value = selectValue(current);
        if (value !== null) {
          path(c, [[x(time), y(0)], [x(time), y(value)]], ink);
          c.beginPath();
          c.arc(x(time), y(value), 4, 0, 2 * Math.PI);
          c.fillStyle = blue;
          c.fill();
        }
        const volumeLabel = current.volume.toFixed(1) + " L";
        const saltLabel = current.concentration === null ? "Tank empty" : current.concentration.toFixed(1) + " g/L";
        text(c, volumeLabel + "  ·  " + saltLabel + " at " + time + " min", 44, 268);
        c.restore();
        return "At " + time + " min, tank volume " + volumeLabel + ". "
          + (current.concentration === null ? "Tank empty." : "Salt concentration " + saltLabel + ".");
      }, width => width < stackBelow ? 542 : 286);
    }
  });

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
    id: "isothermal-ideal-gas", subject: "Thermodynamics", topic: "Properties & Ideal Gases",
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
    id: "carnot-engine-limit", subject: "Thermodynamics", topic: "The Second Law & Carnot Limits",
    title: "Carnot Heat Engine", category: "engineering", status: "interactive",
    summary: "A reversible engine gives the most work possible between two temperatures. A larger temperature difference can raise that limit, but the efficiency depends on the ratio of the two absolute temperatures.",
    formula: "\\eta_{\\max}=1-\\frac{T_C}{T_H}\\qquad W_{\\mathrm{net}}=Q_H-Q_C",
    formulaText: "Maximum efficiency = 1 − TC/TH. Net work = heat in − heat out.",
    controls: [
      { id: "hot-temperature", label: "Hot reservoir", type: "range", min: 400, max: 1000, step: 10, value: 600, unit: "K" },
      { id: "cold-temperature", label: "Cold reservoir", type: "range", min: 250, max: 400, step: 10, value: 300, unit: "K" }
    ],
    notes: ["The model uses 100 kJ of heat input each cycle. The width of each colored bar shows where that energy goes. At equal reservoir temperatures, the engine produces zero net work."],
    mount(ctx) {
      mountChart(ctx, (c, width, state) => {
        const hot = state["hot-temperature"], cold = state["cold-temperature"];
        const efficiency = 1 - cold / hot;
        const work = efficiency * 100, rejected = 100 - work;
        const left = 24, bar = width - 2 * left;
        text(c, "Heat in · 100 kJ at " + hot + " K", left, 44);
        c.fillStyle = "#a64334";
        c.fillRect(left, 54, bar, 22);
        text(c, "Where the energy goes", left, 117);
        c.fillStyle = "#32664a";
        c.fillRect(left, 129, bar * efficiency, 22);
        c.fillStyle = blue;
        c.fillRect(left + bar * efficiency, 129, bar * (1 - efficiency), 22);
        c.fillStyle = "#32664a";
        c.fillRect(left, 178, 10, 10);
        text(c, "Net work · " + work.toFixed(1) + " kJ", left + 18, 187);
        c.fillStyle = blue;
        c.fillRect(left, 205, 10, 10);
        text(c, "Heat out · " + rejected.toFixed(1) + " kJ at " + cold + " K", left + 18, 214);
        const reading = "Maximum efficiency " + work.toFixed(1) + "%";
        text(c, reading, left, 253);
        return "Hot reservoir " + hot + " K and cold reservoir " + cold + " K. Net work "
          + work.toFixed(1) + " kJ from 100 kJ heat input. " + reading + ".";
      });
    }
  });

  register({
    id: "matrix-transformations-2d", subject: "Linear Algebra", topic: "Linear Systems & Transformations",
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
