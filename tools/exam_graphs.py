"""Text alternatives for the diagrams in the Differential Equations archive."""

PROMPTS = {
    "26600fe-f2009-p20": "The arrows follow clockwise spirals that wind closer and closer to the origin.",
    "26600fe-f2015-p02": ("The segments have the same slope across each row. They are horizontal at y = 0 and y = 2, "
                           "slope down on both sides of 0 up to y = 2, and slope up above 2."),
    "26600fe-f2017-p01": ("The slope is the same across each row. It is positive below y = 0, zero at 0 and 2, "
                           "and negative between 0 and 2 and above 2."),
    "26600fe-s2009-p19": ("Arrows point away from the origin along the rising diagonal and toward it along a steep "
                           "falling line. The other curves bend from one line toward the other."),
    "26600fe-s2010-p02": ("Segments are horizontal along y = −2. They slope down above this row and up below it, "
                           "getting steeper farther from the row. The slope is constant along each row."),
    "26600fe-s2015-p02": ("Each row has a constant slope. Segments are horizontal at −1 and 3 on the vertical axis. "
                           "They slope down between those rows and up outside them."),
    "26600fe-s2018-p04": ("The slope is constant along each row. The segments are horizontal at y = −2 and "
                           "nearly vertical near y = 0. They slope down between −2 and 0 and up outside that range."),
    "26600e2-s2022-p07": ("In the x₁–x₂ plane, arrows point down on the negative horizontal axis and up on the positive "
                           "horizontal axis. They point down and right in the upper left, and up and left in the lower "
                           "right. Along a shallow rising diagonal, arrows point away from the origin."),
    "26600fe-s2024-p11": ("A single spiral wraps around the origin in successively larger tilted oval loops. "
                           "No arrowheads indicate the direction of motion."),
}

# Describe each plot in printed A–E order, without naming the method or the correct choice.
CHOICES = {
    "26600fe-f2023-p04": [
        "Curves below 0 rise toward 0. Between 0 and 1 they fall toward 0. Above 1 they rise away from 1.",
        "Curves below 0 rise toward 0. Between 0 and 1 they fall toward 0. Above 1 they fall toward 1.",
        "Curves below 0 fall away from 0. Between 0 and 1 they fall toward 0. Above 1 they rise away from 1.",
        "Curves below 0 rise toward 0. Between 0 and 1 they rise toward 1. Above 1 they rise away from 1.",
        "Curves below 0 fall away from 0. Between 0 and 1 they rise toward 1. Above 1 they rise away from 1.",
    ],
    "26600e1-f2024-p01": [
        "Segments are steep near the horizontal axis and nearly flat near the vertical axis. They slope up in the upper right and lower left.",
        "The slope is constant along each row. It is negative above the horizontal axis, zero on it and positive below it.",
        "Slopes flatten near both axes and steepen toward the corners. They are positive in the upper right and lower left and negative in the other two quadrants.",
        "Slopes flatten near both axes and steepen toward the corners. They are negative in the upper right and lower left and positive in the other two quadrants.",
        "The segments lie along lines radiating from the origin. They are nearly vertical close to the vertical axis and nearly horizontal close to the horizontal axis.",
    ],
    "26600e2-f2024-p04": [
        "Parallel lines slope up to the right. Arrows point toward the descending diagonal through the origin.",
        "Arrows spiral clockwise away from the origin.",
        "Curved paths approach the origin along a shallow rising diagonal and turn away along a steep descending diagonal.",
        "Arrows spiral clockwise toward the origin.",
        "Parallel lines slope down to the right. Arrows point away from the rising diagonal through the origin.",
    ],
    "26600fe-f2024-p05": [
        "The oscillations grow from nearly zero, shrink back to nearly zero and repeat this pattern.",
        "The curve starts above the axis and drops toward it while oscillating. Small oscillations of constant amplitude continue around the axis.",
        "The oscillations start small and grow steadily in amplitude.",
        "The curve starts below the axis, rises to one positive peak and then approaches zero from above.",
        "The oscillations shrink steadily toward zero.",
    ],
    "26600e1-s2024-p03": [
        "Reading from bottom to top, the segments slope up below 1, down between 1 and 2, up between 2 and 3, and up above 3.",
        "Reading from bottom to top, the segments slope up below 1, down between 1 and 2, up between 2 and 3, and down above 3.",
        "Reading from bottom to top, the segments slope up below 1, up between 1 and 2, down between 2 and 3, and up above 3.",
        "Reading from bottom to top, the segments slope up below 1, down between 1 and 2, down between 2 and 3, and up above 3.",
        "Reading from bottom to top, the segments slope down below 1, up between 1 and 2, down between 2 and 3, and up above 3.",
    ],
    "26600e2-s2024-p03": [
        "Displacement decreases toward zero from above without crossing the axis.",
        "Displacement oscillates about zero with decreasing amplitude.",
        "Displacement oscillates about zero with constant amplitude.",
        "Displacement oscillates about zero with increasing amplitude.",
        "Displacement oscillates about zero. Its amplitude repeatedly grows and shrinks.",
    ],
}


def describe_graphs(exam_id, question):
    key = f"{exam_id}-p{question['n']:02d}"
    if key in PROMPTS:
        figure, = [part for part in question["prompt"] if isinstance(part, dict) and "alt" in part]
        figure["alt"] = PROMPTS[key]
    if key in CHOICES:
        for choice in question["choices"]:
            figure, = choice["blocks"]
            figure["alt"] = CHOICES[key]["ABCDE".index(choice["label"])]
