"""Preserve the original wording and answer choices while typesetting math."""

import re

def math(text):
    return r"\(" + text + r"\)"


def display(text):
    return r"\[" + text + r"\]"


def choice_text(text):
    prose = re.fullmatch(r"\\text\{([^{}\\]+)\}", text)
    if prose:
        return prose[1]
    return text if r"\(" in text else math(r"\displaystyle " + text)


MATH_BLOCK = re.compile(r"\\\((.*?)\\\)|\\\[(.*?)\\\]", re.DOTALL)
PRIMES = re.compile(r"\^\{('+)\}")
CONDITION_COMMA = re.compile(
    r",\s*(?=(?:"
    r"(?:[A-Za-z]|\\[A-Za-z]+)'*(?:_\{[^{}]+\}|_\w)?'*(?:\([^()]*\))?"
    r"\s*(?:[=<>]|\\(?:geq?|leq?|ne|in)\b)"
    r"|[-−+]?(?:\\frac\{[^{}]+\}\{[^{}]+\}|[A-Za-z0-9]+|\\[A-Za-z]+)"
    r"\s*(?:[<>]|\\(?:geq?|leq?)\b)"
    r"))"
)
NUMBER = r"[+−-]?(?:\d+(?:\.\d+)?|\d+/\d+)"
NUMERIC_CHOICE = re.compile(rf"\s*(?:{NUMBER}(?:\s*,\s*{NUMBER})*|[\[(]{NUMBER}\s*,\s*{NUMBER}[\])])\s*")


def format_math(text):
    def space_condition(match):
        latex = match[1] if match[1] is not None else match[2]
        latex = PRIMES.sub(r"\1", latex)
        latex = CONDITION_COMMA.sub(lambda _: r",\;", latex)
        return math(latex) if match[1] is not None else display(latex)

    return MATH_BLOCK.sub(space_condition, text)


def format_question_math(question):
    for name in ("prompt", "written"):
        if name in question:
            question[name] = [format_math(part) if isinstance(part, str) else part for part in question[name]]
    for choice in question["choices"]:
        blocks = choice["blocks"]
        if len(blocks) == 1 and isinstance(blocks[0], str) and NUMERIC_CHOICE.fullmatch(blocks[0]):
            numeric = blocks[0].strip().replace("−", "-")
            numeric = re.sub(r"(\d+)/(\d+)", r"\\frac{\1}{\2}", numeric)
            choice["blocks"] = [choice_text(numeric)]
        else:
            choice["blocks"] = [format_math(part) if isinstance(part, str) else part for part in blocks]


SPRING_2024_EXAM_1 = {
    1: (
        ["Find the general solution of the equation", display(r"(t^2+1)\frac{dy}{dt}+4ty=1.")],
        [r"y=\frac{\frac12t^2+C}{t^2+1}",
         r"y=(t^2+1)\bigl(\tan^{-1}(t)+C\bigr)",
         r"y=e^{-4t}\bigl(\tan^{-1}(t)+C\bigr)",
         r"y=\frac{\frac13t^3+t+C}{(t^2+1)^2}",
         r"y=2\ln(t^2+1)+C"]
    ),
    2: (
        ["Solve the initial value problem",
         display(r"\frac{dy}{dx}=\frac{xy+y^2}{x^2},\qquad y(1)=\frac12"),
         r"for \(x>0\) using the substitution \(v=y/x\)."],
        [r"y=\frac{x}{2+\ln x}", r"y=\frac{x}{2-\ln x}", r"y=\frac{1}{2-\ln x}",
         r"y=\frac{x}{4-2x}", r"y=\frac{x}{1+x}"]
    ),
    4: (
        [r"Use Euler’s method with two steps of size \(h=0.5\) to estimate \(y(2)\), where \(y(x)\) solves the initial value problem",
         display(r"y'=2xy-1-\frac{y}{2x},\qquad y(1)=2.")],
        ["4", "6.5", "7.5", "3", "7"]
    ),
    5: (
        ["Solve the initial value problem",
         display(r"y''+y'-12y=0,\qquad y(0)=3,\qquad y'(0)=-4.")],
        [r"y(t)=3e^{-4t}-4e^{3t}", r"y(t)=\frac{16}{7}e^{-3t}+\frac57 e^{4t}",
         r"y(t)=\frac{13}{7}e^{-4t}+\frac87 e^{3t}",
         r"y(t)=-\frac57 e^{-4t}-\frac{16}{7}e^{3t}",
         r"y(t)=\frac{11}{7}e^{-3t}+\frac{10}{7}e^{4t}"]
    ),
    6: (
        [r"A mass-spring-dashpot system with mass \(m=4\), damping constant \(c=4\), and spring constant \(k=17\) is set in free motion with initial conditions \(x(0)=0\) and \(x'(0)=2\), where \(x(t)\) is the displacement from the equilibrium position at time \(t\). Find \(x(2)\)."],
        [r"e^{-1}\sin(4)", r"e^{-1}\cos(4)", r"e^{-1}\cos(4)+e^{-1}\sin(4)",
         r"e^{-2}\cos(1)-e^{-2}\sin(1)", r"e^{-2}\sin(1)"]
    ),
    7: (
        ["Which of the following differential equations has",
         display(r"y(t)=C_1 e^{4t}+C_2te^{4t}+C_3"),
         "as a general solution?"],
        [r"y''-8y'+16y=0", r"y^{(3)}-8y''+16y'+y=0", r"y^{(3)}-8y''+16y'=0",
         r"y^{(3)}-9y''+24y'-16y=0", r"y^{(3)}-16y'=0"]
    ),
    8: (
        [r"Find the value of the parameter \(\alpha\) for which the equation is exact and then find an implicit solution of the initial value problem",
         display(r"(2xy^2+x^2)\,dx+(\alpha x^2y+4y^3)\,dy=0,\qquad y(0)=2.")],
        []
    ),
    9: (
        [r"A ball with mass \(0.2\,\mathrm{kg}\) is thrown upward with initial velocity \(49\,\mathrm{m/s}\) from the ground. There is a force due to air resistance of magnitude \(|v|/25\) directed opposite to the velocity \(v\) (measured in \(\mathrm{m/s}\)). How much time does it take for the ball to reach its maximum height? (Use that the gravitational acceleration \(g=9.8\,\mathrm{m/s^2}\).)"],
        []
    ),
    10: (
        ["Consider the following differential equation:",
         display(r"\frac{dx}{dt}=(x+1)(3-x)+h,"),
         r"where \(h\) is a parameter. Determine the number of critical points depending on the value of \(h\).",
         "(You don’t need to solve the differential equation.)"],
        []
    )
}

TRANSCRIPTIONS = {
    "26600e1-s2024": SPRING_2024_EXAM_1,
    "26600e2-s2022": {
        1: (
            ["Find the general solution of the differential equation", display(r"y^{(4)}+6y''+9y=0.")],
            [r"y(t)=c_1\sin(\sqrt{3}t)+c_2\cos(\sqrt{3}t)",
             r"y(t)=c_1\sin(3t)+c_2\cos(3t)+c_3t\sin(3t)+c_4t\cos(3t)",
             r"y(t)=c_1\sin(\sqrt{3}t)+c_2\cos(\sqrt{3}t)+c_3t\sin(\sqrt{3}t)+c_4t\cos(\sqrt{3}t)",
             r"y(t)=c_1e^{-3t}+c_2te^{-3t}+c_3e^{3t}+c_4te^{3t}",
             r"y(t)=c_1e^{-3t}+c_2e^{3t}+c_3e^{\sqrt{3}t}+c_4e^{-\sqrt{3}t}"]
        )
    },
}


def problem(prompt, *choices):
    """Keep display math blocks separate and preserve answer-letter order."""
    return ([prompt] if isinstance(prompt, str) else prompt, choices)


def vector(a, b):
    return rf"\begin{{pmatrix}}{a}\\{b}\end{{pmatrix}}"


def modes(a, v, b, w):
    return rf"\mathbf{{x}}(t)=c_1e^{{{a}t}}{v}+c_2e^{{{b}t}}{w}"


def oscillation(a, b, v, w, sign):
    return (rf"\begin{{aligned}}&c_1e^{{{a}t}}\left[\cos(3t){v}+\sin(3t){w}\right]\\"
            rf"&\quad+c_2e^{{{b}t}}\left[\cos(3t){w}{sign}\sin(3t){v}\right]\end{{aligned}}")


SPRING_2019_FINAL = {
    1: problem(["Determine the interval where the solution guaranteed to exist for the following initial value problem",
                display(r"(t+2)y'+y=\frac{1}{t-1},\qquad y(0)=\frac12.")],
               r"(1,+\infty)", "(-2,1)", r"(-2,+\infty)", r"(-\infty,-2)", r"(-\infty,1)"),
    2: problem(r"The general solution to \(x^2y'+2xy=e^{3x}\) is",
               r"y=\frac{3}{x^2}e^{3x}+c", r"y=ce^{3x}", r"y=\frac{e^{3x}}{3x^2}+cx^{-2}",
               r"y=\frac{e^{3x}}{2x^2}", r"y=\frac{e^{3x}}{3x}+cx^{-2}"),
    3: problem([r"If \(y=y(x)\) is the solution to",
                display(r"\frac{dy}{dx}=\frac{4xy}{2+x^2},\qquad y(0)=4."),
                r"then \(y(\sqrt{3})=\)"],
               "16", "25", "9", "4", r"2\sqrt{3}"),
    4: problem(["The general solution of the following differential equation",
                display(r"(3x^2+y-4)-(2y-x)\frac{dy}{dx}=0"), "is"],
               "x^3+xy-4x-c=0", "x^3+2xy-c=0", "x^3+2xy+y-c=0", "x^3+2xy-4x-2y^2-c=0",
               "x^3+xy-4x-y^2-c=0"),
    5: problem([r"Determine the values of \(\alpha\), if any, for which all solutions of the differential equation",
                display(r"y''-(2\alpha+4)y'+(\alpha^2+4\alpha+3)y=0"),
                r"tend to zero as \(t\to\infty\)."],
               r"\alpha>-3", r"\alpha<-1", r"\alpha>-1", r"\alpha<-3",
               r"There is no \(\alpha\) for which all solutions tend to zero as \(t\to\infty\)."),
    6: problem([r"Given that \(y_1=t\) is a solution of the following equation:",
                display(r"t^3y''-ty'+y=0."),
                "Which of the following is also a solution?"],
               r"t^2e^{-1/t}", r"t\ln(t)", r"t\ln^2(t)", r"t^2e^t", r"te^{-1/t}"),
    7: problem(["The homogeneous differential equation", display(r"x^2y''-xy'+y=0"),
                "has a set of fundamental solutions given by", display(r"y_1(x)=x,\qquad y_2(x)=x\ln x."),
                "Applying the method of Variation of Parameters, find a particular solution to the nonhomogeneous equation",
                display(r"x^2y''-xy'+y=x,\qquad x>0.")],
               r"y(t)=x\ln x", r"y(t)=\frac{x(\ln x)^3}{3}", r"y(t)=\frac{x(\ln x)^2}{2}",
               r"y(t)=\frac{x^2\ln x}{4}", r"y(t)=\frac{x^3}{4}"),
    8: problem([r"Let \(y(t)\) denote the unique solution to the initial value problem",
                display(r"y'''+3y''+2y'=0\qquad y(0)=2,\quad y'(0)=-1,\quad y''(0)=1."),
                r"What is the value of \(y(1)\)?"],
               "1+2e^{-1}+e^{-2}", "1-e^{-2}", "1+e^{-1}", "e+e^2", "2+e^{-1}+2e^{-2}"),
    9: problem([r"Find a particular solution \(y_p=y_p(t)\) of the second order differential equation",
                display(r"y''-2y'+5y=20\sin t.")],
               r"y_p(t)=2\sin t-\cos t", r"y_p(t)=2\cos t+4\sin t", r"y_p(t)=2\sin t+3\cos t",
               r"y_p(t)=40\sin t", r"y_p(t)=40\cos t"),
    10: problem([r"If \(Y(s)=\mathcal L\{y(t)\}\) is the Laplace transform of the solution to the initial value problem below, what is \(Y(0)\)?",
                 display(r"y''+2y=u_2(t)(t-2)e^{-3(t-2)},\qquad y(0)=0,\quad y'(0)=0.")],
                r"-\frac5{18}", r"\frac1{18}", r"\frac19", r"-\frac{11e^{12}}{18}", r"-\frac{5e^6}{18}"),
    11: problem(r"Solve \(y''+4y=2\delta(t-\pi)\) with the initial conditions \(y(0)=0\) and \(y'(0)=0\).",
                r"y(t)=\sin 2t", r"y(t)=\delta(t-\pi)\sin 2t", r"y(t)=-\delta(t-\pi)\sin 2t",
                r"y(t)=-u_\pi(t)\sin 2t", r"y(t)=u_\pi(t)\sin 2t"),
    12: problem(["Find the Laplace transform of the function",
                 display(r"f(t)=\int_0^t e^{t-\tau}\cos(t-\tau)\tau^3\,d\tau.")],
                r"\frac{6(s+1)}{s^4(s^2+2s+2)}", r"\frac{6}{s^4(1+s^2)}",
                r"\frac{6(s-1)}{s^4(s^2-2s+2)}", r"\frac{6}{s^4(s^2-2s+2)}",
                r"\frac{6s}{(s+1)^4(s^2+1)}"),
    13: problem(["Let", display(r"u(t)=u_1(t)(t-2)^2-u_3(t)\big((t-3)^3-2\big)-u_5(t)e^t"),
                 r"What is the value of \(y(4)\)?"],
                "-2-e^4", "5", "32", "4", "-e^5"),
    14: problem(["Solve the initial value problem",
                 display(r"\begin{aligned}y^{(4)}+y''&=\delta(t-1),\\y(0)=y'(0)=y''(0)&=0,\quad y'''(0)=1.\end{aligned}")],
                r"u_1(t)(t-1+\cos(t-1))+t-\sin(t)", r"u_1(t)(t-1+\sin(t-1))+t+\sin(t)",
                r"u_1(t)(\sin(t-1)+\cos(t-1))+\sin(t)+\cos(t)",
                r"u_1(t)(t-1-\sin(t-1))+t-\sin(t)", r"u_1(t)(t-1-\cos(t-1))+t-\cos(t)"),
    15: problem([r"Find the inverse Laplace transform \(\mathcal L^{-1}\{F(s)\}\) of",
                 display(r"F(s)=\frac{10e^{-s}}{s^2-5s+6}+\frac{2}{s^2-2s+5}.")],
                r"10u_1(t)(e^{3(t-1)}-e^{2(t-1)})+e^t\sin(2t)",
                r"10u_1(t)(e^{3t}-e^{2t})+e^t\sin(2t)+2e^t\sin(2t)",
                r"10u_1(t)(e^{3(t-1)}-e^{2(t-1)})+2e^t\sin(2t)",
                r"10u_1(t)(e^{3t}-e^{2t})+e^t\sin(2t)+e^t\sin(2t)",
                r"10(e^{3t}-e^{2t})+e^t\sin(2t)"),
    16: problem(["Given", display(r"\mathbf{x}'=\begin{pmatrix}1&\alpha\\3&1\end{pmatrix}\mathbf{x},"),
                 r"what are the values of \(\alpha\) if the origin is a saddle point in the phase plane?"],
                r"\alpha>\frac13", r"\alpha<0", r"2>\alpha>-2", r"3>\alpha>1", r"\alpha>\frac12"),
    17: problem(["Find the general solution of the following system",
                 display(r"\mathbf{x}'=\begin{pmatrix}2&7\\1&-4\end{pmatrix}\mathbf{x}.")],
                modes(2, vector(7, 1), -4, vector(0, 1)), modes(2, vector(7, 1), -4, vector(-1, 1)),
                modes(2, vector(1, 0), -4, vector(0, 1)), modes(3, vector(7, 1), -5, vector(-1, 1)),
                modes(3, vector(1, 0), -5, vector(0, 1))),
    18: problem(["Which of the following is a solution to",
                 display(r"\mathbf{x}'=\begin{pmatrix}1&1\\4&-2\end{pmatrix}\mathbf{x}+" + vector(4, 0) + r"e^{-2t}?")],
                *(r"e^{-2t}" + vector(a, b) for a, b in [(2, 2), (6, 8), (0, -4), (4, 6), (2, 4)])),
    19: problem(["Given that",
                 display(r"\mathbf{x}=e^{-t}" + vector(r"\beta", 2)),
                 "is a solution to", display(r"\mathbf{x}'=\begin{pmatrix}-3&5\\-2&4\end{pmatrix}\mathbf{x}."),
                 r"Find \(\beta\)."],
                "8", "5", "18", "2", "3"),
    20: problem(["The general solution to",
                 display(r"\mathbf{x}'=\begin{pmatrix}-1&-2\\5&-3\end{pmatrix}\mathbf{x}"),
                 "can be written as"],
                *(oscillation(-2, -2, vector(2, 1), vector(0, j), s) for j, s in [(-3, "+"), (-3, "-"), (3, "-"), (3, "+")]),
                (r"\begin{aligned}&c_1e^{-t}\left[\cos(3t)" + vector(2, 1) + r"+\sin(3t)" + vector(0, -3) +
                 r"\right]\\&\quad+c_2e^{-3t}\left[\cos(3t)" + vector(0, 3) + r"-\sin(3t)" + vector(2, 1) + r"\right]\end{aligned}"))
}

TRANSCRIPTIONS["26600fe-s2019"] = SPRING_2019_FINAL


SPRING_2015_FINAL = {
    1: problem([r"Let \(y(t)\) be the solution to",
                r"\(ty'+2y=4t^2\) for \(t>0\),",
                display(r"y(1)=5."),
                r"Find \(y(2)\)."],
               "1", r"\frac74", r"\frac52", "4", "5"),
    2: problem(["Identify the differential equation which produces the following direction field.",
                {"crop": [69, 308, 352, 561], "alt": "Direction field for question 2"}],
               *(r"\frac{dy}{dt}=" + rhs for rhs in ["(y+1)(y-3)", "(y+1)(3-y)", "(y-1)(y-3)", "(y-1)(3-y)", "y-3"])),
    3: problem([r"Find the solution \(y(x)\) to",
                display(r"\frac{dy}{dx}=e^{-y/x}+\frac yx,\qquad y(e)=0.")],
               r"y=\ln(\ln x)", r"y=x\ln(\ln x)", r"y=\ln(\ln x+1)-\ln 2",
               r"y=x\ln x-e", r"y=x\ln x-x"),
    4: problem([r"Consider a pond that initially contains 10 million gal of water. Water containing a polluted chemical flows into the pond at the rate of 6 million gal/yr, and the mixture in the pond flows out at the rate of 5 million gal/yr. The concentration \(\gamma(t)\) of chemical in the incoming water varies as \(\gamma(t)=2+\sin 2t\) grams/gal. Let \(Q(t)\) be the amount of chemical at time \(t\) measured by millions of grams. Then what is the right formulation of the differential equation?"],
               r"Q'=6(2+\sin 2t)-\frac{Q}{10-t}", r"Q'=6(2+2\cos 2t)-\frac{5Q}{10-t}",
               r"Q'=6\cdot10^6(2+\sin 2t)-\frac{Q}{10+t}", r"Q'=6\cdot10^6(2+2\cos 2t)-\frac{Q}{10^7}",
               r"Q'=6(2+\sin 2t)-\frac{5Q}{10+t}"),
    5: problem(r"Find the solution for \(\frac{1}{x}\frac{dy}{dx}=\frac{g(x)}{y}\) in implicit form, where \(g(x)\) is a continuous function.",
               "y^2-g(x)x^2=c", r"y-\int\frac{xg(x)}{y}\,dx=c", r"y^2-2\int xg(x)\,dx=c",
               r"y^2-xg(x)\ln y=c", r"y^2-x^2g(x)-\int g(x)\,dx=c"),
    6: problem(["What is the largest open interval in which the solution of the initial value problem below is guaranteed to exist by the Existence and Uniqueness Theorem?",
                display(r"\begin{cases}(t^2+t-2)y'+\frac{e^t}{\sin t}y=\frac{t-4}{t-6}\\y'(2)=-1\end{cases}")],
               r"(0,\pi)", r"(-2,\pi)", "(0,6)", r"(1,\pi)", r"(-\pi,\pi)"),
    7: problem(["Which statements below are TRUE for this autonomous equation",
                display(r"\frac{dy}{dt}=8(y^2-4)^2(y^2+2y)?"),
                "(I) There are precisely three equilibrium solutions.",
                r"(II) \(y=0\) is an asymptotically stable equilibrium solution.",
                r"(III) \(y=-2\) is an asymptotically stable equilibrium solution."],
               r"\text{Only (II)}", r"\text{Only (I) and (III)}", r"\text{Only (II) and (III)}",
               r"\text{Only (I) and (II)}", r"\text{All three are TRUE}"),
    8: problem(["Find an implicit solution of the initial value problem:",
                display(r"\begin{aligned}(6x^2y^2+4e^x-2y\sin 2x)+(4x^3y+\cos 2x)\frac{dy}{dx}&=0,\\y(0)&=1.\end{aligned}")],
               r"2x^3y^2-y\cos 2x+4e^x=3", r"x^3y^2+y\cos 2x+4ye^x=0", r"2x^3y^2+y\cos 2x+4e^x=5",
               r"x^3y^2+y^2\cos 2x+4e^x=5", r"2x^3y^2+y\cos 2x-4ye^x=-3"),
    9: problem(r"Find the general solutions to \(y''+6y'+10y=0\)",
               *(rf"c_1e^{{{a}t}}\cos({arg})+c_2e^{{{a}t}}\sin({arg})"
                 for a, arg in [(-2, "t"), (-3, "t"), (-3, "2t"), (2, "t"), (3, "t")])),
    10: problem(["Solve the initial value problem.",
                 display(r"y''-4y=\cos t,\qquad y(0)=0,\quad y'(0)=0.")],
                r"\frac1{10}e^{2t}-\frac1{10}e^{-2t}-\frac15\cos t",
                r"\frac1{10}e^{2t}+\frac1{10}e^{-2t}-\frac15\cos t",
                r"\frac1{10}e^{2t}-\frac1{10}e^{-2t}-\frac15\sin t",
                r"\frac1{10}e^{2t}+\frac1{10}e^{-2t}-\frac15\cos t-\frac15\sin t",
                r"\frac15e^{2t}+\frac15e^{-2t}-\frac25\cos t"),
    11: problem(["If the method of undetermined coefficients is to be used, find the suitable form for a particular solution of the differential equation",
                 display(r"y''+2y'+y=t+e^{-t}.")],
                "At+Be^{-t}", "At+Bte^{-t}", "At+Bte^{-t}+Ct^2e^{-t}",
                "At+B+Ct^2e^{-t}", "At+B+Ct^3e^{-t}"),
    12: problem([r"Given that a general solution of the homogeneous equation, \(t^2y''+2ty'-2y=0\) on the domain \(t>0\) is \(y=c_1t+c_2t^{-2}\). Using Variation of Parameters, a particular solution \(u_1t+u_2t^{-2}\) of the equation \(t^2y''+2ty'-2y=6t\) is found. Which of the following are satisfied by \(u_1'\) and \(u_2'\)?"],
                r"u_1'=2t^3,\quad u_2'=-6t^5", r"u_1'=3,\quad u_2'=-t^2",
                r"u_1'=t^2,\quad u_2'=-3t^5", r"u_1'=5t^{-2},\quad u_2'=-5t", r"u_1'=2t^{-1},\quad u_2'=-2t^2"),
    13: problem(r"An undamped forced oscillation \(u''+4u=0\) has initial conditions \(u(0)=4\), \(u'(0)=6\). The solution of the initial value problem can be written as \(u=R\cos(\omega t-\delta)\). What are \(R\) and \(\delta\)?",
                r"R=5,\quad\delta=\frac\pi4", r"R=4,\quad\delta=\frac\pi4",
                r"R=2\sqrt{13},\quad\delta=\tan^{-1}\left(\frac12\right)",
                r"R=5,\quad\delta=\tan^{-1}\left(\frac34\right)",
                r"R=\sqrt{13},\quad\delta=\tan^{-1}\left(\frac12\right)"),
    14: problem(["Find the general solution to",
                 display(r"L[y]=y^{(4)}+2y^{(3)}-3y''-8y'-4y=0."),
                 r"Note that \(L[e^{rt}]=(r+1)^2(r^2-4)e^{rt}\)."],
                "Ae^{-t}+Bte^{-t}+Ce^{-2t}+Dte^{2t}", "Ate^{-t}+Bt^2e^{-t}+Ce^{-2t}+Dte^{-2t}",
                "Ae^{-t}+Bte^{-t}+Ce^{-4t}+Dte^{-4t}", "Ate^{-t}+Bt^2e^{-t}+Ce^{2t}+Dte^{-2t}",
                "Ae^{-t}+Bte^{-t}+Ce^{2t}+De^{-2t}"),
    15: problem(["Let",
                 display(r"f(t)=u_1(t)e^t-u_2(t)e^t."), r"If \(F(s)\) is the Laplace transform of \(f(t)\), what is \(F(2)\)?"],
                r"\frac{e^2-e}{2}", r"\frac{e^{-2}-e^{-1}}{2}", "e^{-2}-e^{-1}", "e^{-1}-e^{-2}", "e^2-e"),
    16: problem([r"Let \(y(t)\) be the solution to the initial value problem",
                 display(r"y''+2y'+y=\delta(t-3),\qquad y(0)=0,\quad y'(0)=0."),
                 r"What is \(y(4)\)?"],
                "-e^2", "-e", "e^{-1}", "e^{-2}", "e"),
    17: problem(["If", display(r"F(s)=\mathcal L\left\{\int_0^t\sin(t-\tau)e^{2\tau}\,d\tau\right\}"),
                 r"find \(F(3)\)."],
                *(rf"\frac{{{n}}}{{10}}" for n in [1, 3, 5, 7, 9])),
    18: problem(["In the phase portrait of the system",
                 display(r"\mathbf X'=\begin{pmatrix}-1&2\\-3&4\end{pmatrix}\mathbf X"),
                 "the origin is a"],
                *(r"\text{" + name + "}" for name in ["saddle point", "asymptotically stable node",
                  "asymptotically unstable node", "asymptotically stable spiral point", "asymptotically unstable spiral point"])),
    19: problem(["Find the solution of the given initial value problem",
                 display(r"\mathbf X'=\begin{pmatrix}4&1\\4&4\end{pmatrix}\mathbf X,\qquad \mathbf X(0)=" + vector(2, 0) + ".")],
                *(r"\mathbf X=" + first + second for first, second in [
                    (vector(1, -2) + "e^{2t}", "+" + vector(1, 2) + "e^{6t}"),
                    (vector(1, -1) + "e^{-2t}", "+" + vector(1, -4) + "e^{3t}"),
                    (vector(1, -2) + "e^{4t}", "+" + vector(0, -1) + "e^{4t}"),
                    (vector(1, -2) + "e^{4t}", "+" + vector(0, 1) + "e^{4t}"),
                    (vector(1, 2) + "e^{2t}", "-4" + vector(0, -1) + "e^{6t}")])),
    20: problem(["A particular solution to the system of equations",
                 display(r"\mathbf X'=\begin{pmatrix}2&1\\0&-2\end{pmatrix}\mathbf X+" + vector(1, -6) + "e^t"),
                 "is"],
                *(r"\mathbf X_p=" + choice for choice in [
                    vector(1, -2) + "e^t", vector(1, 2) + "e^t",
                    vector(1, -4) + "e^t+" + vector(0, 1) + "e^{2t}",
                    vector(2, -2) + "e^{-2t}+" + vector(0, 1) + "e^{2t}",
                    vector(1, 2) + "e^t-4" + vector(4, -1) + "e^{-2t}-4" + vector(0, 1) + "e^{2t}"]))
}

TRANSCRIPTIONS["26600fe-s2015"] = SPRING_2015_FINAL


TRANSCRIPTIONS["26600fe-s2024"] = {
    4: problem(
        r"A tank of total volume 200 L initially contains 100 L of pure water. A brine solution of concentration 0.2 kg/L is pumped into the tank at a rate of 10 L/s, and the well-mixed solution in the tank is pumped out at a rate of 7 L/s. Write the initial value problem for the amount of salt \(x(t)\) (in kg) at time \(t\) (in s) before the tank overflows.",
        r"\frac{dx}{dt}=2-\frac{7x}{100};\quad x(0)=0",
        r"\frac{dx}{dt}=0.2-\frac{x}{100+3t};\quad x(0)=0",
        r"\frac{dx}{dt}=10-\frac{7x}{100};\quad x(0)=0",
        r"\frac{dx}{dt}=2-\frac{7x}{100+3t};\quad x(0)=0",
        r"\frac{dx}{dt}=2-\frac{7x}{200-3t};\quad x(0)=100",
    ),
}

TRANSCRIPTIONS["26600e1-f2024"] = {
    5: problem(r"Consider a population of fish that is regularly harvested and has population \(x(t)\) which is modeled by the “Logistic-with-harvest” equation \(x'=x(6-x)-8\). Which of the following is true about the critical points of the system?",
               r"There is a stable point at \(x=0\) and an unstable point at \(x=6\).",
               r"There is an unstable point at \(x=2\) and a stable point at \(x=4\).",
               r"There is a stable point at \(x=2\) and a semistable point at \(x=4\).",
               r"\text{There are no critical points of the system.}",
               r"There is only a stable point at \(x=6\)."),
    9: problem([r"Find the general solution of the Bernoulli equation below using the substitution \(v=y^{-2}\).",
                display(r"y'-y=4y^3,\qquad y>0.")]),
    10: problem([r"A ball with mass \(m=1\,\mathrm{kg}\) is shot upward from the ground level with the initial velocity \(v(0)=v_0\). It is subject to the Earth’s gravitational acceleration \(g=9.8\,\mathrm{m/s^2}\). Air resistance is modeled by a force \(k|v|\) opposite to the velocity, with \(k=2\,\mathrm{kg/s}\).",
                 r"(a) Compute the velocity \(v(t)\) of the ball before it reaches its maximum height.",
                 r"(b) Suppose the ball reaches its maximal height at time \(t_0=\ln 2\) seconds. Show that \(v_0=14.7\,\mathrm{m/s}\)."])
}

TRANSCRIPTIONS["26600e1-f2022"] = {
    5: problem([r"Solve a homogeneous equation by using a substitution \(v=y/x\).",
                display(r"\frac{dy}{dx}=\frac{x^2+3y^2}{2xy},\qquad x>0.")],
               "x^2+3y^2=Cx^5", "x^2+3y^2=Cx^2e^{3x}", "1+y^2=Cx",
               "x^2+y^2=Cx^3", "1+3y^2=Ce^{3x}"),
    6: problem(r"If the Wronskian \(W(f,g)=-3e^{4t}\) and \(f(t)=4e^{2t}\), then \(g(t)\) could be",
               r"\frac34te^{2t}", "12e^{2t}", r"-\frac34te^{2t}", r"-\frac34te^{4t}", r"-\frac32e^{2t}"),
    7: problem(r"Find the general solution of \(y^{(4)}-8y''+16y=0\).",
               r"y=\cos(2x)(C_1+C_2x)+\sin(2x)(C_3+C_4x)", r"y=C_1+C_2x+C_3x^2+C_4x^3",
               r"y=C_1+C_2e^{4x}+C_3e^{-4x}", r"y=C_1+C_2\cos(4x)+C_3\sin(4x)",
               r"y=e^{-2x}(C_1+C_2x)+e^{2x}(C_3+C_4x)"),
    8: problem(["Solve the initial value problem.",
                display(r"y''+2y'-15y=0,\qquad y(0)=3,\quad y'(0)=-7.")])
}

# These two scans had only an answer sheet. Keep questions 1–7 available when
# switching into individual view to work through the written questions 8–10.
TRANSCRIPTIONS["26500e1-f2022"] = {
    1: problem(r"(10 points) Let \(A=\begin{bmatrix}1&2\\3&5\end{bmatrix}\), "
               r"\(B=\begin{bmatrix}3&1\\4&1\end{bmatrix}\), and "
               r"\(C=AB^{-1}=\begin{bmatrix}a&b\\c&d\end{bmatrix}\), then \(a+b+c+d=\)",
               "-7", "8", "7", "-8", "0"),
    2: problem(r"(10 points) Let \(L\) be a linear transformation from \(\mathbb R^3\) to \(\mathbb R^3\) "
               r"whose standard matrix is \(\begin{bmatrix}1&2&3\\0&1&1\\2&3&k\end{bmatrix}\) "
               r"where \(k\) is a real number. Find all values of \(k\) such that \(L\) is one-to-one.",
               *(rf"k\ne {k}" for k in range(1, 6))),
    3: problem([
        "(10 points) Which of the following statements is/are always TRUE?",
        r"(i) If \(A\) is a singular \(8\times 8\) matrix, then its last column must be a linear combination of the first seven columns.",
        r"(ii) Let \(A\) be a \(5\times 7\) matrix such that \(A\cdot\mathbf x=\mathbf b\) is consistent for any \(\mathbf b\in\mathbb R^5\), and let \(B\) be a \(7\times 11\) matrix such that \(B\cdot\mathbf x=\mathbf c\) is consistent for any \(\mathbf c\in\mathbb R^7\). Then, the matrix equation \(AB\cdot\mathbf x=\mathbf b\) is consistent for any \(\mathbf b\in\mathbb R^5\).",
        r"(iii) For any \(m\times n\) matrix \(A\), the dimension of the null space of \(A\) equals the dimension of the null space of its transpose \(A^T\).",
        r"(iv) If \(A\) is an \(m\times n\) matrix, then the set \(\{A\cdot\mathbf x\mid\mathbf x\in\mathbb R^n\}\) is a subspace of \(\mathbb R^m\).",
    ], r"\text{(i) only}", r"\text{(i) and (ii) only}", r"\text{(iv) only}",
       r"\text{(ii) and (iv) only}", r"\text{(iii) and (iv) only}"),
    4: problem(r"(10 points) Compute the determinant of the given matrix "
               r"\(\begin{bmatrix}5&-7&2&2\\0&3&0&-4\\-5&-8&0&3\\0&5&0&-6\end{bmatrix}\).",
               "-20", "20", "18", "2", "0"),
    5: problem("(10 points) Which of the following statements is always TRUE?",
               r"If \(A\) is an \(n\times n\) matrix with all entries being positive, then \(\det(A)>0\).",
               r"If \(A\) and \(B\) are two \(n\times n\) matrices with \(\det(A)>0\) and \(\det(B)>0\), then also \(\det(A+B)>0\).",
               r"If \(A\) and \(B\) are two \(n\times n\) matrices such that \(AB=0\), then both \(A\) and \(B\) are singular.",
               r"If rows of an \(n\times n\) matrix \(A\) are linearly independent, then \(\det(A^TA)>0\).",
               r"If \(A\) is an \(n\times n\) matrix with \(A^2=I_n\), then \(\det(A)=1\)."),
    6: problem(r"(10 points) Let \(A=\begin{bmatrix}1&2&6\\2&6&3\\3&8&10\end{bmatrix}\) and let its inverse \(A^{-1}=[b_{ij}]\). Find \(b_{12}\).",
               "14", "-14", "1", "-1", "6"),
    7: problem(r"(10 points) Let \(\mathbf v_1=\begin{bmatrix}1\\2\\5\end{bmatrix}\), "
               r"\(\mathbf v_2=\begin{bmatrix}-2\\-3\\1\end{bmatrix}\) and "
               r"\(\mathbf x=\begin{bmatrix}-4\\-5\\13\end{bmatrix}\), and \(\mathcal B=\{\mathbf v_1,\mathbf v_2\}\). "
               r"Then \(\mathcal B\) is a basis for \(H=\operatorname{span}\{\mathbf v_1,\mathbf v_2\}\). "
               r"Determine if \(\mathbf x\) is in \(H\), and if it is, find the coordinate vector of \(\mathbf x\) relative to \(\mathcal B\).",
               *(rf"[\mathbf x]_{{\mathcal B}}=\begin{{bmatrix}}{x}\\{y}\end{{bmatrix}}"
                 for x, y in [(1, 2), (2, 1), (2, 2), (3, 2), (2, 3)])),
}

TRANSCRIPTIONS["26500e2-f2022"] = {
    1: problem(["(10 points) Let",
                display(r"A=\begin{bmatrix}1&0&2&0&-1\\1&2&4&-2&-1\\2&3&7&-3&-2\end{bmatrix}"),
                r"Let \(a\) be the rank of \(A\) and \(b\) be the nullity of \(A\), find \(5b-3a\)."],
               "25", "17", "9", "1", "0"),
    2: problem(r"(10 points) Let \(\mathbf u=\begin{bmatrix}2\\0\\1\end{bmatrix}\), "
               r"\(\mathbf v=\begin{bmatrix}3\\1\\0\end{bmatrix}\), and "
               r"\(\mathbf w=\begin{bmatrix}1\\-1\\c\end{bmatrix}\) where \(c\) is a real number. "
               r"The set \(\{\mathbf u,\mathbf v,\mathbf w\}\) is a basis for \(\mathbb R^3\) provided that \(c\) is not equal",
               "-2", "2", "-3", "3", "-1"),
    3: problem("(10 points) Which of the following statements is always TRUE?",
               r"If \(A\mathbf x=\lambda\mathbf x\) for some vector \(\mathbf x\), then \(\lambda\) is an eigenvalue of \(A\).",
               r"If \(\mathbf v\) is an eigenvector corresponding to eigenvalue \(2\), then \(-\mathbf v\) is an eigenvector corresponding to eigenvalue \(-2\).",
               r"If \(B\) is invertible, then matrices \(A\) and \(B^{-1}AB\) could have different sets of eigenvalues.",
               r"If \(\lambda\) is an eigenvalue of matrix \(A\), then \(\lambda^2\) is an eigenvalue of matrix \(A^2\).",
               r"If \(-5\) is an eigenvalue of matrix \(B\), then matrix \(B-5I\) is not invertible."),
    4: problem([
        r"(10 points) Let \(\mathbb P_3\) be the vector space of all polynomials of degree at most 3. Which of the following subsets are subspaces of \(\mathbb P_3\)?",
        r"(i) A set of polynomials in \(\mathbb P_3\) satisfying \(p(0)=p(1)\).",
        r"(ii) A set of polynomials in \(\mathbb P_3\) satisfying \(p(0)p(1)=0\).",
        r"(iii) A set of polynomials in \(\mathbb P_3\) with integer coefficients.",
    ], r"\text{(i) only}", r"\text{(i) and (ii) only}", r"\text{(i) and (iii) only}",
       r"\text{(ii) only}", r"\text{(ii) and (iii) only}"),
    5: problem(["(10 points) Consider the differential equation",
                display(r"\begin{bmatrix}x'(t)\\y'(t)\end{bmatrix}=\begin{bmatrix}1&3\\-2&2\end{bmatrix}\begin{bmatrix}x(t)\\y(t)\end{bmatrix}."),
                "Then the origin is"],
               r"\text{an attractor}", r"\text{a repeller}", r"\text{a saddle point}",
               r"\text{a spiral point}", r"\text{none of the above}"),
    6: problem([
        "Which of the following matrices are diagonalizable over the real numbers?",
        r"(i) \(\begin{bmatrix}2&-5\\3&-6\end{bmatrix}\)  (ii) \(\begin{bmatrix}4&1\\0&4\end{bmatrix}\)  "
        r"(iii) \(\begin{bmatrix}1&-1&3\\0&5&-2\\0&0&7\end{bmatrix}\)  (iv) \(\begin{bmatrix}7&1&1\\0&2&2\\0&1&3\end{bmatrix}\)",
    ], r"\text{(i) and (iii) only}", r"\text{(iii) and (iv) only}", r"\text{(i), (iii) and (iv) only}",
       r"\text{(i), (ii) and (iii) only}", r"\text{(i), (ii) and (iv) only}"),
    7: problem(r"(10 points) A real \(2\times 2\) matrix \(A\) has an eigenvalue \(\lambda_1=2+i\) with corresponding eigenvector "
               r"\(\mathbf v_1=\begin{bmatrix}3-i\\4+i\end{bmatrix}\). Which of the following is the general REAL solution "
               r"to the system of differential equations \(\mathbf x'(t)=A\mathbf x(t)\)?",
               r"c_1e^{2t}\begin{bmatrix}3\cos t-\sin t\\4\cos t+\sin t\end{bmatrix}+c_2e^{2t}\begin{bmatrix}3\sin t+\cos t\\4\sin t-\cos t\end{bmatrix}",
               r"c_1e^{2t}\begin{bmatrix}-3\cos t+\sin t\\4\cos t-\sin t\end{bmatrix}+c_2e^{2t}\begin{bmatrix}3\sin t-\cos t\\4\sin t-\cos t\end{bmatrix}",
               r"c_1e^{2t}\begin{bmatrix}3\cos t-\sin t\\4\cos t+\sin t\end{bmatrix}+c_2e^{2t}\begin{bmatrix}3\sin t-\cos t\\4\sin t-\cos t\end{bmatrix}",
               r"c_1e^{2t}\begin{bmatrix}3\cos t+\sin t\\4\cos t-\sin t\end{bmatrix}+c_2e^{2t}\begin{bmatrix}3\sin t+\cos t\\4\sin t-\cos t\end{bmatrix}",
               r"c_1e^{2t}\begin{bmatrix}3\cos t+\sin t\\4\cos t-\sin t\end{bmatrix}+c_2e^{2t}\begin{bmatrix}3\sin t-\cos t\\4\sin t+\cos t\end{bmatrix}"),
}
