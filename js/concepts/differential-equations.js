(function () {
  const units = [
    {
      title: "First-Order Equations",
      topics: [
        ["1.1", "ode-models", "Differential Equations & Models",
          "A differential equation relates a function to its derivatives. To build a model, choose what changes and write a rule for its rate of change.",
          "If a population grows at a rate proportional to its size, write P′ = kP. The unknown is the whole function P(t)."],
        ["1.2", "ode-initial-values", "General Solutions & Initial Values",
          "Integrating a rate gives a family of solutions. An initial value picks one member of that family.",
          "For y′ = 2t, integrating gives y = t² + C. With y(0) = 3, the particular solution is y = t² + 3."],
        ["1.3", "ode-slope-fields", "Slope Fields & Solution Curves",
          "In y′ = f(t, y), the right side gives the slope at each point. Short line segments drawn with those slopes show how solutions move.",
          "For y′ = y, slopes are positive above y = 0 and negative below it. The line y = 0 is itself a solution."],
        ["1.4", "ode-separable", "Separable Equations",
          "If the right side can be written as a function of t times a function of y, put the y terms on one side and the t terms on the other. Then integrate.",
          "For y′ = 2ty, dividing by y gives ln|y| = t² + C, so y = Ce^(t²). Check y = 0 separately because the division skips it."],
        ["1.5", "ode-integrating-factor", "Linear First-Order Equations",
          "Write the equation as y′ + p(t)y = q(t). Multiply by the integrating factor μ(t) = exp(∫p(t) dt) so the left side becomes (μy)′.",
          "For y′ + 3y = e^(2t), use μ = e^(3t). Integrating (μy)′ = e^(5t) gives y = e^(2t)/5 + Ce^(−3t)."],
        ["1.6", "ode-substitution-exact", "Substitutions & Exact Equations",
          "A substitution can turn a harder equation into one you already know how to solve. For M dx + N dy = 0, check whether Mᵧ = Nₓ to see if it is exact.",
          "Use v = y/x for equations depending on y/x and v = y^(1−n) for Bernoulli equations. For an exact equation, find a function F with Fₓ = M and Fᵧ = N, then set F = C."]
      ]
    },
    {
      title: "Applications & Numerical Methods",
      topics: [
        ["2.1", "ode-population", "Population Models",
          "Exponential growth assumes a constant growth rate per individual. The logistic model slows growth as the population approaches its carrying capacity.",
          "In P′ = rP(1 − P/K) with r > 0, the population grows when 0 < P < K and falls when P > K. K is the carrying capacity."],
        ["2.2", "ode-stability", "Equilibria & Stability",
          "For an autonomous equation y′ = f(y), equilibrium values make f(y) zero. Check the sign of f on each side to see whether nearby solutions move toward or away from an equilibrium.",
          "For the logistic model, positive populations near 0 move away from 0. Populations near K move toward K from either side."],
        ["2.3", "ode-velocity", "Acceleration & Velocity Models",
          "Acceleration is the rate of change of velocity. A simple drag model subtracts a term proportional to velocity from a constant acceleration.",
          "In the notes, v′ = 10 − 0.1v and v(0) = 0. The solution is v(t) = 100(1 − e^(−0.1t)), so the velocity approaches 100."],
        ["2.4", "ode-euler", "Euler’s Method",
          "Euler’s method estimates the next value by taking a short step along the current slope.",
          "Use yₙ₊₁ = yₙ + h·f(tₙ, yₙ). For y′ = y and y(0) = 1, a step of 0.1 gives y(0.1) ≈ 1.1."],
        ["2.5", "ode-euler-error", "Step Size & Euler Error",
          "Smaller steps usually improve Euler’s estimate over a fixed interval. The slope changes along the solution, so errors build up when you reuse straight-line steps.",
          "Compare y′ = y at t = 0.2 with y(0) = 1. One step of 0.2 gives 1.20. Two steps of 0.1 give 1.21, closer to e^0.2 ≈ 1.2214."]
      ]
    },
    {
      title: "Second-Order Equations & Vibrations",
      topics: [
        ["3.1", "ode-second-order", "Second-Order Equations",
          "A second-order equation contains y″. An initial value problem typically gives both the starting value and the starting slope.",
          "For y″ = 6t, integrate twice to get y′ = 3t² + C₁ and y = t³ + C₁t + C₂. The two initial conditions determine C₁ and C₂."],
        ["3.2", "ode-linear-solutions", "General Solutions of Linear Equations",
          "For a homogeneous second-order linear equation, two independent solutions form the general solution. For a nonhomogeneous equation, add one particular solution.",
          "The Wronskian W = y₁y₂′ − y₁′y₂ can check independence. If it’s nonzero at a point, the two solutions are independent."],
        ["3.3", "ode-characteristic-roots", "Constant Coefficients",
          "Try y = e^(rt) and solve the characteristic equation. The form of the solution depends on whether the roots are distinct, repeated, or complex.",
          "Distinct real roots give two exponentials. A repeated root r gives e^(rt) and te^(rt). Complex roots α ± βi give e^(αt) times cosine and sine terms."],
        ["3.4", "ode-vibrations", "Mechanical Vibrations",
          "For a mass on a spring, the spring pulls back toward equilibrium and damping opposes motion. The model is mx″ + cx′ + kx = 0.",
          "With no damping, the mass oscillates at angular frequency √(k/m). With light damping, the oscillation gets smaller over time."],
        ["3.5", "ode-nonhomogeneous", "Undetermined Coefficients & Variation of Parameters",
          "Use undetermined coefficients when the forcing has a form you can guess, like an exponential or sine. Variation of parameters builds a particular solution from the homogeneous solutions.",
          "For y″ − 4y′ + 4y = te^(2t) + cos(3t), the root r = 2 is repeated. Multiply the exponential trial term by t². The sine and cosine trial terms can stay as they are."],
        ["3.6", "ode-resonance", "Forced Oscillations & Resonance",
          "A repeating force drives the system at its own frequency. In the undamped model, forcing at the natural frequency makes the oscillation amplitude grow over time.",
          "For mx″ + kx = F₀ cos(ωt), compare the driving frequency ω with the natural frequency √(k/m)."]
      ]
    },
    {
      title: "First-Order Systems & Eigenvalues",
      topics: [
        ["4.1", "ode-first-order-systems", "First-Order Systems",
          "A system tracks several changing quantities together. You can turn a second-order equation into a first-order system by making velocity its own variable.",
          "If x₁ = y and x₂ = y′, then y″ + 4y = 0 gives x₁′ = x₂ and x₂′ = −4x₁."],
        ["4.2", "ode-elimination", "Method of Elimination",
          "Solve one equation for a variable and substitute into the other. This can turn a coupled system into a single higher-order equation.",
          "If x′ = 2y and y′ = −x/2, then x″ = 2y′ = −x. Solve for x first, then recover y from y = x′/2."],
        ["5.1", "ode-matrix-systems", "Matrices & Linear Systems",
          "A linear system can be written as x′ = Ax + f(t). The matrix collects the coefficients, and the vector f(t) collects the forcing terms.",
          "For x′ = x + 2y + 3 and y′ = 2x + y − 2, the rows of A are (1, 2) and (2, 1). The forcing vector is (3, −2)."],
        ["5.2", "ode-eigenvalues", "Eigenvalues & Homogeneous Systems",
          "If Av = λv, then e^(λt)v solves x′ = Ax. With enough independent eigenvectors, add their solutions to match the initial condition.",
          "Real eigenvalues give exponential motion along eigenvectors. Complex eigenvalues give sine and cosine terms, with growth or decay set by their real part."],
        ["5.5", "ode-repeated-eigenvalues", "Repeated Eigenvalues",
          "A repeated eigenvalue can have more than one independent eigenvector. If there aren’t enough, a generalized eigenvector supplies the missing solution.",
          "If (A − λI)w = v and (A − λI)v = 0, the two solution terms are e^(λt)v and e^(λt)(tv + w)."],
        ["5.3", "ode-phase-portraits", "Phase Portraits",
          "A phase portrait shows how the variables move together. The signs of the eigenvalues help explain whether solutions move in, move out, or spiral.",
          "Two real eigenvalues with opposite signs give a saddle. Complex eigenvalues with negative real part give a spiral sink."],
        ["5.6", "ode-matrix-exponential", "Matrix Exponentials",
          "For a constant matrix A, the solution of x′ = Ax with initial vector x₀ is x(t) = e^(At)x₀.",
          "The notes use A = 2I + B with B² = 0. Since I and B commute, e^(At) = e^(2t)(I + tB)."],
        ["5.7", "ode-forced-systems", "Nonhomogeneous Linear Systems",
          "Add a particular solution to the homogeneous solution. For constant forcing b, try a constant vector xₚ and solve Axₚ + b = 0.",
          "For time-dependent forcing, variation of parameters uses xₚ = e^(At)v(t) and solves v′ = e^(−At)f(t)."]
      ]
    },
    {
      title: "Laplace Transforms",
      topics: [
        ["7.1", "ode-laplace", "Laplace Transforms & Inverses",
          "A Laplace transform turns a function of time into a function of s. The inverse transform takes you back to time.",
          "The transform of 1 is 1/s, and the transform of e^(at) is 1/(s − a), where the integrals converge."],
        ["7.2", "ode-laplace-ivp", "Laplace Transforms & Initial Values",
          "Transform the differential equation and solve for Y(s). Initial values show up directly when you transform the derivatives.",
          "For y′, the transform is sY(s) − y(0). For y″, it is s²Y(s) − sy(0) − y′(0)."],
        ["7.3", "ode-laplace-shifts", "Translation & Partial Fractions",
          "Multiplying a time function by e^(at) shifts its transform from F(s) to F(s − a). Partial fractions split a rational transform into pieces you can invert.",
          "For example, 1/[s(s + 1)] = 1/s − 1/(s + 1), so the inverse is 1 − e^(−t)."],
        ["7.4", "ode-laplace-properties", "Derivatives, Integrals & Products of Transforms",
          "Multiplying a time function by t corresponds to taking the negative derivative of its transform. Integrating a time function from 0 to t divides its transform by s.",
          "A product F(s)G(s) corresponds to the convolution of f and g in time, found by integrating f(τ)g(t − τ) from 0 to t."],
        ["7.5", "ode-step-inputs", "Periodic & Piecewise Inputs",
          "A unit step turns a term on at a chosen time. For a periodic input, the Laplace transform can be found from the integral over one period.",
          "The transform of u(t − a)f(t − a) is e^(−as)F(s). Write the delayed function in terms of t − a before using the rule."],
        ["7.6", "ode-impulses", "Impulses & the Dirac Delta",
          "A Dirac delta models an impulse delivered at one instant. Its total area is one, so a coefficient in front sets the size of the impulse.",
          "For an impulse at time a > 0, the transform of δ(t − a) is e^(−as). In a mass–spring equation, an impulse changes velocity instantly."]
      ]
    }
  ];

  for (const unit of units) {
    for (const [section, id, title, summary, example] of unit.topics) {
      window.ConceptFramework.register({
        id, title, subject: "Differential Equations", topic: unit.title, section,
        category: "mathematics", status: "notes", summary, notes: [example]
      });
    }
  }
})();
