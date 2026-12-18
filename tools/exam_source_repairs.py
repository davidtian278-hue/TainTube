"""Source-checked repairs for PDF layouts the reader cannot extract reliably."""

from exam_transcriptions import choice_text, display


def diagram(bounds, alt):
    return {"crop": bounds, "alt": alt}


PROMPTS = {
    ("fe-f2019", 12): [
        r"For the system \(\mathbf{x}'=\begin{bmatrix}5&5\\-8&-7\end{bmatrix}\mathbf{x}\), the origin is",
    ],
    ("fe-f2019", 14): [
        r"Let \(\begin{bmatrix}x\\y\end{bmatrix}\) be the solution of the initial value problem",
        display(r"\begin{bmatrix}x\\y\end{bmatrix}'=\begin{bmatrix}3&-1\\1&5\end{bmatrix}\begin{bmatrix}x\\y\end{bmatrix},\qquad\begin{bmatrix}x(0)\\y(0)\end{bmatrix}=\begin{bmatrix}1\\2\end{bmatrix},"),
        r"find \(x(1)\).",
    ],
    ("fe-f2023", 17): [
        r"Find the inverse Laplace transform of \(F(s)=\dfrac{4s-3}{s^2-4s+29}\).",
    ],
    ("fe-s2010", 14): [
        "Find the solution of the initial value problem",
        display(r"y''-3y'+2y=\delta(t-2);\qquad y(0)=0,\quad y'(0)=1."),
    ],
    ("fe-s2017", 15): [
        "Find the Laplace transform of",
        display(r"f(t)=\begin{cases}0,&0\le t<1\\te^t,&t\ge1.\end{cases}"),
    ],
    ("fe-s2017", 20): [
        r"Let \(\Phi(t)=\begin{pmatrix}e^t&e^{3t}\\-e^t&e^{3t}\end{pmatrix}\) be a fundamental matrix of the homogeneous system",
        display(r"\mathbf{x}'(t)=\begin{pmatrix}2&1\\1&2\end{pmatrix}\mathbf{x}(t)."),
        "Which of the following is a particular solution to the nonhomogeneous system",
        display(r"\mathbf{x}'(t)=\begin{pmatrix}2&1\\1&2\end{pmatrix}\mathbf{x}(t)+\begin{pmatrix}0\\4e^t\end{pmatrix}\ ?"),
    ],
    ("fe-s2010", 2): [
        "Identify the differential equation that produces the given direction field.",
        diagram([67, 464, 352, 681], "Direction field for question 2"),
    ],
    ("fe-s2010", 6): [
        r"If \(y=y(x)\) is a solution of",
        display(r"y'=\frac yx+\frac xy,\qquad x>0\quad\text{and}\quad y(1)=2,"),
        r"then \(y(e)=\)",
    ],
    ("fe-s2010", 17): [
        r"The function \(x_1(t)\) determined by the initial value problem",
        display(r"\begin{cases}x_1'=x_2\\x_2'=-x_1\end{cases}"),
        r"with initial conditions \(x_1(0)=1\) and \(x_2(0)=1\) is given by",
    ],
    ("e2-f2024", 7): [
        r"Find the Laplace transform of the function \(f(t)=(1+\cos t)^2\).",
        r"[Hint. You may want to use that \(\cos^2 t=(1+\cos 2t)/2\).]",
    ],
    ("fe-s2009", 18): [
        r"In the phase portrait of the system \(\vec{x}'=\begin{pmatrix}-1&1\\-4&-1\end{pmatrix}\vec{x}\), the origin is a",
    ],
    ("fe-s2009", 20): [
        r"The general solution of the system \(\vec{x}'=\begin{pmatrix}3&-1\\1&1\end{pmatrix}\vec{x}\) is",
    ],
    ("fe-s2009", 21): [
        "Let",
        display(r"\mathbf A=\begin{pmatrix}-2&1\\1&-2\end{pmatrix},\qquad\vec g=\begin{pmatrix}2\\0\end{pmatrix}."),
        r"Which of the following is the general solution to the system \(\vec{x}'=\mathbf A\vec{x}+e^{-2t}\vec g\)?",
    ],
    ("fe-s2009", 22): [
        r"Consider the system \(\vec{x}'=\begin{pmatrix}\alpha&1\\-1&0\end{pmatrix}\vec{x}\).",
        r"For what values of \(\alpha\) is the origin an asymptotically unstable node?",
    ],
    ("fe-s2024", 2): [
        "What is the largest open interval in which the solution of the initial value problem",
        display(r"(t-3)y'+\frac{\sqrt{t-1}}{6}y=\frac{2}{t-10},\qquad y(5)=2"),
        "is guaranteed to exist by the Existence and Uniqueness Theorem?",
    ],
    ("fe-f2022", 7): [
        r"Find all values of \(k\) for which the general solution to",
        display(r"y''+2(1-k)y'+k^2y=0"),
        r"has the form \(y=C_1e^{ax}\cos bx+C_2e^{ax}\sin bx\), where \(b\ne0\). (Note: \(a\) is allowed to be 0.)",
    ],
    ("fe-s2010", 4): [
        "The general solution of the differential equation",
        display(r"y'=\frac{1}{x}\frac{y}{1-y}-(1-x)\frac{y}{1-y}"),
        "in implicit form is",
    ],
    ("e1-s2023", 5): [
        r"Consider a population \(P(t)\) satisfying the the initial value problem for the logistic equation",
        display(r"\frac{dP}{dt}=0.01P(100-P),\qquad P(0)=P_0."),
        "Which of the following statements are correct?",
        r"(i) If \(P_0>0\), then \(\lim_{t\to\infty} P(t)=100\).",
        r"(ii) If \(P_0\ne100\), then \(P(t)\ne100\) for all \(t>0\).",
        r"(iii) If \(0<P_0<100\) then then we can find \(t>0\) such that \(P(t)=0\).",
    ],
    ("fe-s2018", 4): [
        "Identify the differential equation that corresponds to the direction field on the right.",
        diagram([221, 462, 574, 735], "Direction field for question 4"),
    ],
    ("fe-f2017", 1): [
        "Identify the differential equation corresponding to the direction field below.",
        diagram([180, 94, 455, 297], "Direction field for question 1"),
    ],
    ("fe-f2015", 2): [
        "Identify the differential equation that produces the given direction field.",
        diagram([37, 384, 268, 621], "Direction field for question 2"),
    ],
    ("e2-f2023", 3): [
        "Consider the following system of equations",
        display(r"\begin{aligned}x_1'&=x_1+x_2+x_3\\x_2'&=x_1-2x_2+4x_3\\x_3'&=x_1+4x_2-2x_3.\end{aligned}"),
        r"Assume that for some non-zero constant vector \(\mathbf v\), \(\mathbf x(t)=e^{3t}\mathbf v\) is a solution to the above system. Which of the following vectors can \(\mathbf v\) equal?",
    ],
    ("e2-f2022", 2): [
        r"A damped forced oscillation \(x(t)\) satisfies the differential equation",
        display(r"x''+2x'+5x=\cos(2t)."),
        r"The steady periodic solution \(x_{sp}(t)\) can be written in the form",
        display(r"x_{sp}(t)=C\cos(\omega t-\alpha)."),
        r"What are the values of \(C\), \(\omega\) and \(\alpha\)?",
    ],
    ("fe-f2017", 17): [
        r"The Laplace Transform of \(f(t)=\int_0^t\tau^2 e^{-\tau}\sin\{\pi(t-\tau)\}\,d\tau\) is",
    ],
    ("fe-f2023", 19): [
        "Find the Laplace transform of",
        display(r"f(t)=\begin{cases}t,&\text{if }3\le t<5,\\0,&\text{otherwise.}\end{cases}"),
    ],
    ("fe-s2024", 19): [
        "Find the Laplace transform of",
        display(r"f(t)=\begin{cases}1,&\text{if }0\le t<2,\\t^2,&\text{if }2\le t.\end{cases}"),
    ],
    ("fe-f2008", 11): [
        "Which of the following functions below is a particular solution to the differential equation",
        display(r"y''+y=\frac{1}{\cos t}?"),
    ],
    ("fe-f2008", 14): [
        r"A ball of mass \(m=0.1\,\mathrm{kg}\) is dropped from a tower of \(100\,\mathrm{m}\) high. (The intial velocity is 0). Suppose the magnitude of the air resistance force is \(mg\left(2|v|/10-v^2/100\right)\,\mathrm{kg}\cdot\mathrm{m/sec^2}\). Which of the following function describes the velocity of the ball? (The gravitational constant is \(g=9.8\,\mathrm{m/sec^2}\).)",
    ],
    ("fe-f2008", 15): [
        r"Which of the following is a particular solution to the system \(\mathbf{x}'=\mathbf{A}\mathbf{x}+e^{2t}\mathbf{g}\), where",
        display(r"\mathbf A=\begin{pmatrix}2&-1\\3&-2\end{pmatrix},\quad\mathbf g=\begin{pmatrix}-1\\-3\end{pmatrix}."),
    ],
    ("fe-f2009", 20): [
        r"The phase portrait for a linar system of the form \(\mathbf{x}'=\mathbf{A}\mathbf{x}\), where \(\mathbf A\) is a \(2\times2\) matrix, is shown below. If \(r_1\) and \(r_2\) denote the eigenvalues of \(\mathbf A\), then what can you conclude about \(r_1\) and \(r_2\) by examining the phase portrait?",
        diagram([162.59, 314, 453.12, 545.11], "Phase portrait for question 20"),
    ],
    ("fe-f2010", 20): [
        r"A particular solution \(\mathbf{x}_p(t)\) to the nonhomogeneous linear system \(\mathbf{x}'=\mathbf{A}\mathbf{x}+\mathbf{g}\), where",
        display(r"\mathbf A=\begin{pmatrix}2&1\\0&1\end{pmatrix},\qquad\mathbf g=t\begin{pmatrix}1\\0\end{pmatrix}"),
        "is",
    ],
    ("fe-f2018", 18): [
        r"The real \(2\times2\) matrix \(A\) has an eigenvalue \(\lambda_1=3+2i\) with corresponding eigenvector \(\mathbf v_1=\begin{pmatrix}1\\2i\end{pmatrix}\). Then the general solution of the system of differential equations",
        display(r"\mathbf{x}'(t)=A\mathbf{x}(t)"),
        r"is \(\mathbf{x}(t)=\)",
    ],
    ("fe-s2018", 20): [
        r"The \(2\times2\) matrix \(A=\begin{pmatrix}-3&-1\\2&-1\end{pmatrix}\) has complex eigenvalues \(r=-2\pm i\). An eigenvector corresponding to \(r=-2+i\) is \(\begin{pmatrix}1\\-1-i\end{pmatrix}\). The system",
        display(r"\mathbf{x}'=A\mathbf{x}+\begin{pmatrix}3\\-4\end{pmatrix}e^{-2t}"),
        r"has one solution given by \(\mathbf{x}(t)=\begin{pmatrix}1\\2\end{pmatrix}e^{-2t}\). What is the general solution to the system?",
    ],
    ("e2-f2022", 10): [
        r"Find the matrix exponential \(e^{\mathbf{A}t}\) for the system \(\mathbf{x}'=\mathbf A\mathbf x\) below:",
        display(r"\begin{aligned}x_1'&=5x_1-4x_2\\x_2'&=2x_1-x_2.\end{aligned}"),
    ],
    ("e2-s2023", 5): [
        r"Consider a \(2\times2\) matrix \(\mathbf A=\begin{bmatrix}-1&-2\\5&-3\end{bmatrix}\). Then, a general solution of the linear system \(\mathbf{x}'=\mathbf A\mathbf x\) is",
    ],
    ("e2-f2023", 9): [
        r"Find a real-valued general solution of the system \(\mathbf{x}'=\mathbf A\mathbf x\), where",
        display(r"\mathbf A=\begin{bmatrix}5&-9\\2&-1\end{bmatrix}."),
    ],
    ("fe-s2023", 15): [
        r"The general solution to the nonhomogeneous linear system \(\mathbf{x}'=\mathbf A\mathbf x+\mathbf g\), where",
        display(r"\mathbf A=\begin{bmatrix}0&-1\\1&0\end{bmatrix},\qquad\mathbf g=\begin{bmatrix}1\\0\end{bmatrix}"),
        "is",
    ],
    ("e2-s2024", 5): [
        r"Let \(\mathbf{x}(t)=\begin{bmatrix}x_1\\x_2\end{bmatrix}\) be the particular solution to the initial value problem",
        display(r"\mathbf{x}'(t)=\begin{bmatrix}1&2\\2&1\end{bmatrix}\mathbf{x}(t),\qquad\mathbf{x}(0)=\begin{bmatrix}-1\\2\end{bmatrix}."),
        r"Find \(x_1(1)\).",
    ],
    ("e2-s2024", 7): [
        r"Given that \(\mathbf{x}_1(t)=\begin{bmatrix}e^{4t}\\-e^{4t}\end{bmatrix}\) is a solution of the system of differential equations,",
        display(r"\mathbf{x}'=\begin{bmatrix}3&-1\\1&5\end{bmatrix}\mathbf x,"),
        r"find another solution \(\mathbf{x}_2(t)\) of the system such that \(\mathbf{x}_1(t)\) and \(\mathbf{x}_2(t)\) are linearly independent.",
    ],
    ("fe-f2024", 1): [
        r"A population \(P(t)\) is modeled by the logistic equation",
        display(r"P'=\frac{1}{12}P(12-P)"),
        r"and initial value \(P(0)=3\). What will the population \(P(t)\) be when \(t=\ln(3)\)?",
    ],
    ("fe-f2024", 4): [
        r"A tank of total volume 100 L initially contains 30 L of pure water. A brine solution containing 0.5 kg/L of salt is pumped into the tank at a rate of 10 L/min, and the well-mixed solution in the tank is pumped out at a constant rate. The tank is full after 10 minutes. Let \(x(t)\) be the amount of salt (in kg) at time \(t\) (in min) before the tank is full. Which differential equation does \(x(t)\) satisfy?",
        "[Hint: Find the flow out rate first.]",
    ],
    ("fe-f2024", 6): [
        r"If \(\dfrac{du}{dx}=3x^2u-u\) and \(u(0)=3\), find \(u(2)\).",
    ],
    ("fe-f2024", 10): [
        r"Let \(y\) be the solution to the initial value problem",
        display(r"y'''+4y'=0;\qquad y(0)=1,\quad y'(0)=2,\quad y''(0)=3."),
        r"What is the value of \(y(\pi/2)\)?",
    ],
    ("fe-f2024", 11): [
        "Consider",
        display(r"\mathbf{x}(t)=C_1\begin{bmatrix}1\\1\end{bmatrix}e^t+C_2\left(\begin{bmatrix}1\\0\end{bmatrix}+t\begin{bmatrix}1\\1\end{bmatrix}\right)e^t."),
        r"Then \(\mathbf{x}(t)\) is a general solution of the system \(\mathbf{x}'=\mathbf A\mathbf x\) with",
    ],
    ("fe-f2024", 14): [
        r"Consider a \(2\times2\) matrix \(\mathbf A=\begin{bmatrix}2&-1\\1&2\end{bmatrix}\). Then, a general solution of the linear system \(\mathbf{x}'=\mathbf A\mathbf x\) is",
    ],
    ("fe-f2024", 15): [
        r"Determine the trajectory and the direction of motion for the following system in \(xy\)-plane.",
        display(r"\begin{cases}x'=-2y,\\y'=\frac12x.\end{cases}"),
    ],
    ("fe-f2024", 17): [
        "After applying the Laplace Transform to the differential equation:",
        display(r"x''+4x'+3x=2e^{-3t};\qquad x(0)=a,\quad x'(0)=b,"),
        r"one obtains that \(X(s)=\mathcal L\{x(t)\}\) is given by the algebraic formula:",
        display(r"X(s)=\frac{2}{(s+1)(s+3)^2}+\frac{3s+8}{(s+1)(s+3)}."),
        r"Find the values of \(a\) and \(b\).",
    ],
    ("fe-f2024", 18): [
        "Which of the following functions solves the initial value problem",
        display(r"y'''=f(t);\qquad y(0)=y'(0)=y''(0)=0."),
        "[Hint: Use the Laplace Transform.]",
    ],
    ("fe-f2024", 19): [
        "Consider an initial value problem",
        display(r"x''+x=\delta(t-\pi)-5\delta(t-2\pi);\qquad x(0)=0,\quad x'(0)=0."),
        r"Find the value of \(x\left(\dfrac{3\pi}{2}\right)\).",
    ],
    ("fe-f2024", 20): [
        r"Find the Inverse Laplace Transform of \(F(s)=\dfrac{3s+1}{(s-3)^2+16}\).",
    ],
    ("e1-f2023", 1): [
        "Find the explicit solution to the initial value problem",
        display(r"\begin{cases}\dfrac{dy}{dx}=\dfrac{xy}{\sqrt{1+x^2}}\\y(0)=1\end{cases}"),
    ],
    ("e1-f2023", 4): [
        r"Use Euler’s method with step size \(h=\dfrac12\) to find the approximate value of \(y(1)\), where \(y(x)\) is the solution to the initial value problem",
        display(r"y'=4x+y,\qquad y(0)=-8."),
    ],
    ("e1-f2023", 9): [
        r"A population’s size at time \(t\) is \(x(t)\) and is modeled by the differential equation",
        display(r"\frac{dx}{dt}=\frac13x(x-3).\tag{*}"),
        r"(a) Sketch a phase diagram for the differential equation in \((*)\). What does this phase diagram tell you about \(\lim_{t\to\infty}x(t)\) if \(x(0)=1\)?",
        r"(b) Find an explicit solution to \((*)\) when \(x(0)=1\).",
    ],
    ("e2-s2023", 7): [
        r"Find \(e^{\mathbf A t}\) for the following matrix",
        display(r"\mathbf A=\begin{bmatrix}-4&0\\-1&-4\end{bmatrix}."),
    ],
    ("e1-s2022", 5): [
        r"Find the general solution of a homogeneous equation using substitution \(v=\dfrac yx\).",
        display(r"\frac{dy}{dx}=\frac{4x^2+3y^2}{2xy}"),
    ],
    ("fe-s2024", 11): [
        r"Given the phase portrait of the system \(\mathbf{x}'=\mathbf A\mathbf x\), what are the possible eigenvalues of the matrix \(\mathbf A\)?",
        diagram([273.27, 85.13, 509.03, 224.23], "Phase portrait for question 11"),
    ],
    ("fe-s2009", 19): [
        r"The phase portrait for a linear system of the form \(\vec{x}'=A\vec{x}\), where \(A\) is a \(2\times2\) matrix, is shown below. If \(r_1\) and \(r_2\) denote the eigenvalues of \(A\), then what can you conclude about \(r_1\) and \(r_2\) by examining the phase portrait?",
        diagram([148.22, 120.86, 450.99, 351.98], "Phase portrait for question 19"),
    ],
}

CHOICES = {
    ("fe-s2010", 2): ["y'=" + rhs for rhs in ("1-2y", "y+2", "-(y+2)", "y-2", "1+2y")],
    ("fe-s2010", 6): ["0", r"6\sqrt{e}", r"e\sqrt6", r"\sqrt6", r"\frac{\sqrt6}{e}"],
    ("fe-s2010", 7): [
        r"\frac14e^t-\frac14e^{-t}",
        r"\frac14e^t+\frac14e^{-t}-\frac12\cos(t)",
        r"\frac14e^t-\frac14e^{-t}-\frac12\sin(t)",
        r"\frac14e^t+\frac14e^{-t}-\frac12\cos(t)-\frac12\sin(t)",
        r"\frac12e^t+\frac12e^{-t}-\cos(t)",
    ],
    ("fe-f2024", 13): [
        r"\(b=-\dfrac12\) and \(b=\dfrac12\)",
        r"-\frac12<b<0",
        r"b<-\frac12",
        "b=0",
        r"0<b<\frac12",
    ],
    ("fe-f2024", 15): [
        r"\text{Circle, clockwise}",
        r"\text{Ellipse, clockwise}",
        r"\text{Ellipse, counterclockwise}",
        r"\text{Parabola, counterclockwise}",
        r"\text{None of the above}",
    ],
    ("fe-f2024", 18): [
        rf"y(t)={coefficient}\int_0^t\tau^{power} f(t-\tau)\,d\tau"
        for coefficient, power in ((r"\frac12", 2), (r"\frac16", 3), (r"\frac16", 2), ("2", 2), ("6", 3))
    ],
    ("fe-s2010", 4): [
        r"y+\ln|y-1|=\ln|x|-x-\frac12x^2+C",
        r"y+\ln|y-1|=-\frac1{x^2}-1+C",
        r"y-\ln|y|=\ln|x|+x-\frac12x^2+C",
        r"y-\ln|y|=-\frac1{x^2}-1+C",
        r"y-\ln|y|=\ln|x|-x+\frac12x^2+C",
    ],
    ("fe-s2018", 4): [rf"\frac{{dy}}{{dt}}={rhs}" for rhs in (
        r"y+2", r"2y(y+2)", r"\frac{y+2}{2y}", r"\frac{2y}{y+2}", r"y^3(y+2)^2",
    )],
    ("fe-f2017", 1): ["y'=" + rhs for rhs in (
        "-y(y-2)^2", "-y^2(y-2)", "y(y-2)", "y(y-2)^2", "-y(y-2)",
    )],
    ("fe-f2008", 14): [
        r"v(t)=\frac{10gt}{10+gt}\,\mathrm{m/sec}.",
        r"v(t)=gt\,\mathrm{m/sec}.",
        r"v(t)=5(1-e^{-gt/5})\,\mathrm{m/sec}.",
        r"v(t)=5(1+e^{gt/5})\,\mathrm{m/sec}.",
        r"\text{None of the above.}",
    ],
    ("e2-f2023", 3): [
        r"\begin{bmatrix}" + r"\\".join(v) + r"\end{bmatrix}"
        for v in (("-2", "1", "1"), ("0", "-1", "1"), ("1", "1", "-1"), ("1", "1", "1"), ("1", "0", "0"))
    ],
    ("e2-f2022", 2): [
        r"C=\frac{\sqrt{17}}{17},\quad\omega=2,\quad\alpha=\tan^{-1}\!\left(\frac14\right)",
        r"C=\sqrt{17},\quad\omega=2,\quad\alpha=\tan^{-1}\!\left(\frac{2}{\sqrt{17}}\right)",
        r"C=\frac{1}{17},\quad\omega=1,\quad\alpha=\tan^{-1}\!\left(\frac{\sqrt{17}}{17}\right)",
        r"C=\frac{5}{17},\quad\omega=1,\quad\alpha=-\tan^{-1}\!\left(\frac{\sqrt{17}}{17}\right)",
        r"C=\frac{\sqrt{17}}{17},\quad\omega=2,\quad\alpha=\tan^{-1}(4)",
    ],
}

CHOICE_REPLACEMENTS = {
    ("fe-f2019", 18): {"A": r"F(s)=\frac{4s-4}{(s^2-2s+5)^2},\qquad s>0"},
    ("e1-s2023", 6): {"A": r"\{\cos 2t,\ t\sin 2t,\ t\cos 2t,\ \sin 2t\}"},
    ("fe-f2009", 12): {"D": r"-t\sin t+(\ln|\sin t|)\cos t"},
    ("fe-s2010", 1): {"D": r"r=\frac{b\pm\sqrt{b^2-4b}}{2}"},
    ("fe-s2010", 16): {"A": r"ty''=\sin(t)y'-\frac1t y+t^2."},
    ("fe-s2010", 17): {"C": r"x_1(t)=\frac12(e^t+e^{-t})"},
    ("fe-f2022", 4): {"A": r"100\ln 2", "C": r"200\ln 5"},
    ("fe-s2024", 2): {"E": r"All real numbers except \(10\)"},
}

WRITTEN = {
    ("fe-f2008", 11): [
        "Written Answer Question (a): Find the general solution to the above differential equation using the method of variation of parameters.",
        "Hint:",
        display(r"\int(\cos t)^n\sin t\,dt=\begin{cases}-\frac{(\cos t)^{n+1}}{n+1}+C&\text{when }n\ne-1\\-\ln|\cos t|+C&\text{when }n=-1\end{cases}."),
    ],
    ("fe-f2008", 12): [
        r"Written Answer Question (b): Write down your solution for \(y(t)\).",
    ],
    ("fe-f2008", 13): [
        r"Written Answer Question (c): What is \(L\{y\}\)?",
    ],
    ("fe-f2008", 14): [
        r"Written Answer Question (d): Write down the initial value problem describing \(v(t)\).",
    ],
    ("fe-f2008", 15): [
        "Written Answer Question (e): Write down the general solution to the above system.",
        r"Hint: \(\begin{pmatrix}1\\1\end{pmatrix}\) and \(\begin{pmatrix}1\\3\end{pmatrix}\) are eigenvectors of \(\mathbf A\) with eigenvalues \(1\) and \(-1\) respectively.",
    ],
}


def apply_source_repair(exam_id, question):
    if (exam_id, question["n"]) == ("16600e1-s2024", 1):
        answers = (
            r"\((-1, 2, -6)\) and Radius \(7\)",
            r"Center \((-1, 2, -6)\) and Radius \(\sqrt{8}\)",
            r"Center \((1, -2, 6)\) and Radius \(\sqrt{8}\)",
            r"Center \((-1, 2, -6)\) and Radius \(\sqrt{7}\)",
            r"Center \((1, -2, 6)\) and Radius \(7\)",
        )
        assert [choice["label"] for choice in question["choices"]] == list("ABCDE")
        for choice, answer in zip(question["choices"], answers, strict=True):
            choice["blocks"] = [answer]
    if not exam_id.startswith("26600"):
        return question
    key = (exam_id.removeprefix("26600"), question["n"])
    if key in PROMPTS:
        question["prompt"] = PROMPTS[key]
    if key in CHOICES:
        assert [choice["label"] for choice in question["choices"]] == list("ABCDE"), key
        for choice, value in zip(question["choices"], CHOICES[key]):
            choice["blocks"] = [choice_text(value)]
    if key in CHOICE_REPLACEMENTS:
        for choice in question["choices"]:
            value = CHOICE_REPLACEMENTS[key].get(choice["label"])
            if value is not None:
                choice["blocks"] = [choice_text(value)]
    if key in WRITTEN:
        question["written"] = WRITTEN[key]
    return question
