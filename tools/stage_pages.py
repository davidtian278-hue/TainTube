"""Stage the static site while retaining generated exam archives in the checkout."""

import argparse
import json
import re
from pathlib import Path
from shutil import copy2, copytree

ROOT = Path(__file__).resolve().parents[1]
EXAM_ARCHIVE = ROOT / "assets" / "exams"
OFFLINE_EXAM_FOLDERS = {"answers", "by-concept", "problems-pdf"}
PUBLIC_DIRECTORIES = ("assets", "css", "js")
RUNTIME_MANIFEST_FIELDS = (
    "readerManifest", "studyManifest", "conceptsManifest", "hintsManifest", "explanationsManifest"
)
SOLUTION_LINK = re.compile(r"assets/exams/[^/\s]+/solutions/[^\s\"'<>?#]+\.pdf")
WARNING_BYTES = 750_000_000
PAGES_LIMIT_BYTES = 1_000_000_000


def omit_offline_exams(directory, entries, linked_solutions):
    folder = Path(directory)
    if folder.parent == EXAM_ARCHIVE:
        return OFFLINE_EXAM_FOLDERS.intersection(entries)
    if folder.name == "solutions" and folder.parent.parent == EXAM_ARCHIVE:
        return {entry for entry in entries if (folder / entry).relative_to(ROOT).as_posix() not in linked_solutions}
    return set()


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def official_answer_urls():
    urls = {}
    for name, url_field in (("download_index.json", "ansSourceUrl"), ("exams.json", "answersSourceUrl")):
        for path in EXAM_ARCHIVE.glob("*/" + name):
            for exam in read_json(path):
                local, url = exam.get("answersPdf"), exam.get(url_field)
                if local and url and url.startswith("https://"):
                    urls[local] = url
    return urls


def prepare_exam_assets():
    catalog_path = EXAM_ARCHIVE / "courses.json"
    subjects = read_json(catalog_path)
    manifest_paths = {ROOT / subject[field] for subject in subjects
                      for field in RUNTIME_MANIFEST_FIELDS if subject.get(field)}
    source_files = [ROOT / "index.html", catalog_path, *sorted(manifest_paths)]
    source_files.extend((ROOT / "js").rglob("*.js"))
    source_files.extend((ROOT / "css").rglob("*.css"))
    linked_solutions = {link for path in source_files
                        for link in SOLUTION_LINK.findall(path.read_text(encoding="utf-8"))}

    answer_urls = official_answer_urls()
    reader_overrides = {}
    for subject in subjects:
        path = ROOT / subject["readerManifest"]
        exams = read_json(path)
        changed = False
        for exam in exams:
            provenance = exam.get("answerKeyProvenance")
            key_links = [(exam, "archivedKey")]
            if isinstance(provenance, dict):
                key_links.append((provenance, "pdf"))
            for record, field in key_links:
                local = record.get(field)
                if isinstance(local, str) and local.startswith("assets/exams/") and "/answers/" in local:
                    record.pop(field)
                    if local in answer_urls:
                        record[field] = answer_urls[local]
                    changed = True
        if changed:
            reader_overrides[path.relative_to(ROOT)] = exams
    return linked_solutions, reader_overrides


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, help="new directory for the public site")
    output = parser.parse_args().output.resolve()
    if any(output.is_relative_to(ROOT / name) for name in PUBLIC_DIRECTORIES):
        parser.error("the output directory must be outside the public source directories")
    linked_solutions, reader_overrides = prepare_exam_assets()
    output.mkdir(parents=True)

    for name in ("index.html", ".nojekyll"):
        copy2(ROOT / name, output / name)
    for name in PUBLIC_DIRECTORIES:
        copytree(ROOT / name, output / name,
                 ignore=lambda directory, entries: omit_offline_exams(directory, entries, linked_solutions))
    for path, exams in reader_overrides.items():
        (output / path).write_text(json.dumps(exams, separators=(",", ":"), ensure_ascii=False) + "\n",
                                   encoding="utf-8")

    size = sum(file.stat().st_size for file in output.rglob("*") if file.is_file())
    print(f"Staged Pages site: {size / 1_000_000:.1f} MB")
    if size > PAGES_LIMIT_BYTES:
        raise SystemExit("The staged site exceeds the 1 GB GitHub Pages limit.")
    if size >= WARNING_BYTES:
        print("::warning::The staged site has reached 750 MB of the 1 GB GitHub Pages limit.")


if __name__ == "__main__":
    main()
