"""Manually verified answer locations for exams with incomplete PDF controls."""

CHOICE_ROWS = {
    "26100fe-s2015": {
        18: (79, 125, (435, 461, 488, 514, 541)),
        20: (79, 107, (457, 483, 509, 536, 563)),
    },
    "26500e1-f2022": {
        1: (109, 147, (174, 196, 217, 237, 258)),
        2: (109, 159, (486, 508, 529, 550, 571)),
        3: (109, 221, (262, 283, 304, 325, 346)),
        4: (109, 151, (474, 495, 516, 538, 558)),
        5: (110, 493, (135, 152, 180, 207, 225)),
        6: (110, 150, (416, 437, 458, 479, 500)),
        7: (110, 182, (187, 220, 254, 288, 322)),
    },
    "26500e2-f2022": {
        1: (111, 145, (211, 232, 254, 275, 296)),
        2: (111, 148, (463, 484, 505, 526, 547)),
        3: (111, 489, (137, 158, 192, 224, 245)),
        4: (111, 210, (458, 479, 500, 521, 542)),
        5: (111, 214, (192, 213, 234, 255, 276)),
        6: (111, 230, (447, 468, 489, 510, 531)),
        7: (111, 310, (176, 210, 244, 278, 312)),
    },
}


def repair_printed_choices(exam_id, questions):
    def box(x0, y0, x1, y1):
        return [round(value / .95, 2) for value in (x0, y0, x1, y1)]

    rows = CHOICE_ROWS.get(exam_id, {})
    for question in questions:
        if question["n"] not in rows:
            continue
        left, right, centers = rows[question["n"]]
        for i, (option, y) in enumerate(zip(question["choices"], centers, strict=True)):
            top = (centers[i - 1] + y) / 2 if i else y - 8
            bottom = (y + centers[i + 1]) / 2 if i + 1 < len(centers) else y + 10
            option["marker"] = box(left, y - 5, left + 12, y + 5)
            option["target"] = box(left, top, right, bottom)
            if exam_id == "26100fe-s2015":
                option["blocks"] = [{"crop": box(left + 12, y - 8, right, y + 8)}]
        if exam_id == "26100fe-s2015":
            question["prompt"] = [{"crop": box(76, question["region"][1] * .95, 505, centers[0] - 10)}]
            question.pop("source", None)

    if exam_id == "26100fe-s2015":
        # The scan prints 7 twice. The key uses 6 for the first occurrence.
        numbers = {q["n"] for q in questions}
        if 6 not in numbers:
            next(q for q in questions if q["n"] == 7)["n"] = 6
            questions.append({
                "n": 7, "page": 4, "region": [0, 59, 612, 415],
                "prompt": [{"crop": [80, 61, 533, 195]}],
                "choices": [
                    {"label": label, "marker": [82, top, 97, top + 14],
                     "target": [81, top - 4, right, bottom],
                     "blocks": [{"crop": [98, top - 4, right, bottom]}]}
                    for label, (top, bottom, right) in zip(
                        "ABCDE", [(201, 218, 260), (222, 247, 267), (253, 279, 267),
                                  (284, 310, 267), (315, 342, 267)], strict=True)
                ],
            })
        if 16 not in numbers:
            questions.append({
                "n": 16, "page": 8, "region": [0, 436.61, 612, 720.72],
                "prompt": [{"crop": [80, 436, 532, 462]}],
                "choices": [
                    {"label": label, "marker": [82, y, 97, y + 14],
                     "target": [81, y - 2, 135, y + 16], "blocks": [text]}
                    for label, y, text in [("A", 466, "True"), ("B", 494, "False")]
                ],
            })
        questions.sort(key=lambda q: q["n"])
