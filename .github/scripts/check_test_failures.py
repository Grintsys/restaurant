"""Fail the pipeline only on test failures that are not already known and justified.

Usage: python check_test_failures.py <test log> <known failures file>
"""

import re
import sys

FAILURE = re.compile(r"^(?:FAIL|ERROR): \S+ \((\S+)\)", re.MULTILINE)


def known_failures(path):
    with open(path, encoding="utf-8") as file:
        lines = (line.split("#", 1)[0].strip() for line in file)
        return {line for line in lines if line}


def main(log_path, known_path):
    with open(log_path, encoding="utf-8") as file:
        log = file.read()

    if not re.search(r"^Ran \d+ tests?", log, re.MULTILINE):
        print("::error::La suite no llegó a ejecutarse; revise el registro de pruebas.")
        return 1

    failed = set(FAILURE.findall(log))
    known = known_failures(known_path)
    new = sorted(failed - known)
    fixed = sorted(known - failed)

    print(f"Fallas encontradas: {len(failed)} (conocidas: {len(failed & known)}, nuevas: {len(new)})")
    for test in fixed:
        print(f"::notice::Ya pasa y puede quitarse de la lista de fallas conocidas: {test}")
    for test in new:
        print(f"::error::Falla nueva: {test}")
    return 1 if new else 0


if __name__ == "__main__":
    sys.exit(main(*sys.argv[1:3]))
