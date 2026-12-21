"""The committed fixtures must equal what the Python domain logic produces now.

If this fails, the domain changed: regenerate with
`python backend/tests/gen_contract_fixtures.py` and update the TypeScript ports in
mobile/src/domain so `npm test` (Jest) passes against the same file.
"""
import json

from tests.gen_contract_fixtures import OUT, build


def test_fixtures_are_up_to_date():
    committed = json.loads(OUT.read_text(encoding="utf-8"))
    assert committed == build()
