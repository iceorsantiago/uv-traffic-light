"""Light-weight typo tolerance for incoming messages (accessibility: dysgraphia,
small keyboards, haste). No ML needed: the command vocabulary is tiny, so a
weighted Damerau-Levenshtein distance is enough and fully explainable.

Costs: insert/delete = 1, adjacent-key substitution = 0.5, other substitution = 1,
adjacent transposition = 0.5. So "UB" -> "UV" costs 0.5 (B is next to V) while
an arbitrary one-letter change on a 2-letter word is rejected, avoiding false hits.
"""
import re
import unicodedata

_ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"]
_POS = {c: (r, i) for r, row in enumerate(_ROWS) for i, c in enumerate(row)}


def _adjacent(a: str, b: str) -> bool:
    if a not in _POS or b not in _POS:
        return False
    (r1, c1), (r2, c2) = _POS[a], _POS[b]
    return abs(r1 - r2) <= 1 and abs(c1 - c2) <= 1


def strip_accents(text: str) -> str:
    return "".join(
        c for c in unicodedata.normalize("NFD", text) if unicodedata.category(c) != "Mn"
    )


def normalize(text: str) -> str:
    return re.sub(r"[^a-z0-9 ]+", " ", strip_accents(text).lower()).strip()


def distance(a: str, b: str) -> float:
    n, m = len(a), len(b)
    d = [[0.0] * (m + 1) for _ in range(n + 1)]
    for i in range(n + 1):
        d[i][0] = float(i)
    for j in range(m + 1):
        d[0][j] = float(j)
    for i in range(1, n + 1):
        for j in range(1, m + 1):
            if a[i - 1] == b[j - 1]:
                sub = 0.0
            elif _adjacent(a[i - 1], b[j - 1]):
                sub = 0.5
            else:
                sub = 1.0
            d[i][j] = min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + sub)
            if i > 1 and j > 1 and a[i - 1] == b[j - 2] and a[i - 2] == b[j - 1]:
                d[i][j] = min(d[i][j], d[i - 2][j - 2] + 0.5)
    return d[n][m]


def _threshold(word: str) -> float:
    n = len(word)
    return 0.5 if n <= 2 else 1.0 if n <= 4 else 2.0


def match(token: str, vocabulary: dict[str, str]) -> str | None:
    """Return the canonical value for the closest vocabulary word, or None.

    vocabulary maps accepted spellings/aliases -> canonical key. Ties between
    different canonical keys are treated as ambiguous (None) so we never guess.
    """
    token = normalize(token)
    if not token:
        return None
    if token in vocabulary:
        return vocabulary[token]
    scored = [(distance(token, w), canon, w) for w, canon in vocabulary.items()]
    best = min(s[0] for s in scored)
    candidates = {c for dist, c, w in scored if dist == best and best <= _threshold(w)}
    return candidates.pop() if len(candidates) == 1 else None


def to_gsm_safe(text: str) -> str:
    """Keep replies in plain GSM-7 (ASCII): one accented letter would switch the
    SMS to UCS-2 and cut the limit from 160 to 70 characters."""
    return strip_accents(text).replace("ñ", "n").encode("ascii", "ignore").decode()
