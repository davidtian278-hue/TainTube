/**
 * Registry of Engineering & Mathematics concepts.
 *
 * These starter entries demonstrate the data structure and parameter-control
 * schema without implementing full visualizations yet.
 *
 * To turn any entry into a live visualization later:
 *   1. Add a `mount(ctx)` function (here or in its own file loaded before main.js).
 *   2. Change `status` from "planned" to "interactive".
 */
(function () {
  const { register } = window.ConceptFramework;

  register({
    id: "damped-harmonic-oscillator",
    title: "Damped Harmonic Oscillator",
    category: "engineering",
    status: "planned",
    summary:
      "Placeholder framework entry for visualizing underdamped, critically damped, and overdamped second-order mechanical systems.",
    formula: "m x''(t) + c x'(t) + k x(t) = 0",
    controls: [
      { id: "damping", label: "Damping ratio (zeta)", type: "range", min: 0, max: 2, step: 0.05, value: 0.2 },
      { id: "frequency", label: "Natural frequency (omega_n)", type: "range", min: 0.5, max: 5, step: 0.1, value: 2.0, unit: "rad/s" },
      { id: "showEnvelope", label: "Show decay envelope", type: "checkbox", value: true }
    ],
    notes: [
      "Framework slot ready: when mount(ctx) is implemented, the sliders above will drive ctx.state in real time."
    ]
    // Example mount(ctx) signature:
    // mount(ctx) {
    //   const { canvas, ctx: draw, width, height } = ctx.createCanvas(300);
    //   function render() { /* draw using ctx.state.damping, etc. */ }
    //   ctx.onUpdate(render);
    //   render();
    // }
  });

  register({
    id: "fourier-series-synthesis",
    title: "Fourier Series Synthesis",
    category: "mathematics",
    status: "planned",
    summary:
      "Placeholder framework entry for decomposing periodic waveforms into sums of sines and cosines.",
    formula: "f(x) = a_0 / 2 + sum_{n=1}^{N} [ a_n cos(nx) + b_n sin(nx) ]",
    controls: [
      { id: "harmonics", label: "Number of harmonics (N)", type: "range", min: 1, max: 25, step: 1, value: 5 },
      { id: "showComponents", label: "Show individual harmonics", type: "checkbox", value: false }
    ],
    notes: [
      "Framework slot ready: add mount(ctx) with ctx.createCanvas() or ctx.createSVG() when you are ready to build this visualization."
    ]
  });
})();
