#!/usr/bin/env bash
set -euo pipefail
root="$(cd -- "$(dirname -- "$0")" && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf -- "$tmp"' EXIT
cd "$tmp"
cp "$root/"*.py "$root/fixtures/"*.preregistration.json .
cases=(road10 unrelated-populated sector3-closed sector3-open)
for c in "${cases[@]}"; do gzip -dc "$root/fixtures/$c.fixture.json.gz" > "$c.fixture.json"; done
sha256sum --check "$root/fixtures/fixtures.sha256"
sha256sum --check "$root/fixtures/sector3-fixtures.sha256"
export PYTHONDONTWRITEBYTECODE=1
python -W error test_lot_compiler.py
for c in "${cases[@]}"; do python -W error lot_compiler.py "$c.fixture.json" --output "$c.receipt.json"; done
python -W error verify_fixture_outputs.py road10 unrelated-populated
python -W error verify_sector_pair.py --fixture-dir "$tmp"
python - <<'PY'
import json
from collections import Counter
from pathlib import Path

def receipt(c):return json.loads(Path(c+'.receipt.json').read_bytes())

a,b=[receipt(c) for c in ('road10','unrelated-populated')]
assert len(a['lots'])==9 and a['blocked']==[] and a['protection']['retainedStructureCount']==157
assert b['lots']==[] and b['protection']['retainedStructureCount']==43
assert Counter(q['reason'] for q in b['blocked'])=={'region_boundary_touched':14,'preset_does_not_fit_measured_block_or_reservation':1}
assert all(q['disposition']=='retain_unmodified_source_with_explicit_hold_no_clearance_claim' for q in b['blocked'])
PY

python -W error verify_mapped_reservations.py "$root/fixtures/reservations-mapped.json"
