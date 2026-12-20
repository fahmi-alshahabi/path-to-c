"""Bounded sampling of the government's bulk domestic EPC file.

The bulk file is a ~20 GB zip with one JSON-lines file per year. Instead of downloading
all of it, we read the zip's central directory and range-download only the first N MB
of the years we need, then inflate the deflate stream incrementally. Each line is
``{"certificate_number": ..., "document": "<JSON string>"}``.

Nothing with addresses is written to disk except the raw compressed slice, which stays
in the git-ignored ``data/raw`` folder.
"""

from __future__ import annotations

import json
import logging
import struct
import zlib
from collections.abc import Iterator
from dataclasses import asdict
from pathlib import Path

import httpx
import pyarrow as pa
import pyarrow.parquet as pq

from pathtoc.epc import Certificate, CertificateParseError, parse_certificate

log = logging.getLogger(__name__)

API = "https://api.get-energy-performance-data.communities.gov.uk/api/files/domestic/json"
DATA_DIR = Path(__file__).resolve().parents[3] / "data"
TOKEN_FILE = Path(__file__).resolve().parents[3] / ".secrets" / "epc_api_token.txt"


def _token() -> str:
    return TOKEN_FILE.read_text(encoding="utf-8").strip()


def signed_url(client: httpx.Client) -> str:
    """The API answers with a 302 to a short-lived signed storage URL."""
    res = client.get(API, headers={"Authorization": f"Bearer {_token()}"}, follow_redirects=False)
    location = res.headers.get("location")
    if res.status_code not in (301, 302, 303, 307) or not location:
        raise RuntimeError(f"expected a redirect to the bulk file, got HTTP {res.status_code}")
    return str(location)


def entry_offsets(index_path: Path, name: str, client: httpx.Client, url: str) -> tuple[int, int]:
    """(data_start, compressed_size) for one zip entry, using the cached central directory."""
    # utf-8-sig: tolerate a BOM (Windows PowerShell 5.1 adds one when redirecting output).
    index = json.loads(index_path.read_text(encoding="utf-8-sig"))
    entry = next((e for e in index["entries"] if e["name"] == name), None)
    if entry is None:
        raise KeyError(f"{name} not in bulk index")
    head = client.get(
        url, headers={"Range": f"bytes={entry['localOffset']}-{entry['localOffset'] + 65535}"}
    ).content
    signature, *_ = struct.unpack_from("<I", head, 0)
    if signature != 0x04034B50:
        raise RuntimeError("local file header not found")
    name_len, extra_len = struct.unpack_from("<HH", head, 26)
    return entry["localOffset"] + 30 + name_len + extra_len, int(entry["compressed"])


def download_slice(year: int, megabytes: int, *, index_path: Path | None = None) -> Path:
    """Range-download the first ``megabytes`` of one year's compressed data (resumable)."""
    index_path = index_path or DATA_DIR / "raw" / "bulk-index.json"
    out = DATA_DIR / "raw" / f"certificates-{year}.deflate.part"
    out.parent.mkdir(parents=True, exist_ok=True)
    with httpx.Client(timeout=httpx.Timeout(60.0, read=300.0)) as client:
        url = signed_url(client)
        start, size = entry_offsets(index_path, f"certificates-{year}.json", client, url)
        want = min(size, megabytes * 1024 * 1024)
        have = out.stat().st_size if out.exists() else 0
        if have >= want:
            log.info("already have %s MB of %s", have // 2**20, year)
            return out
        headers = {"Range": f"bytes={start + have}-{start + want - 1}"}
        with client.stream("GET", url, headers=headers) as res, out.open("ab") as fh:
            res.raise_for_status()
            for chunk in res.iter_bytes(1 << 20):
                fh.write(chunk)
    return out


def iter_documents(path: Path) -> Iterator[tuple[str, dict[str, object]]]:
    """Yield (certificate_number, document) from a raw deflate slice; stops cleanly at the cut."""
    inflater = zlib.decompressobj(-zlib.MAX_WBITS)
    buffer = b""
    with path.open("rb") as fh:
        while chunk := fh.read(1 << 20):
            buffer += inflater.decompress(chunk)
            *lines, buffer = buffer.split(b"\n")
            for line in lines:
                if not line.strip():
                    continue
                try:
                    row = json.loads(line)
                    document = json.loads(row["document"])
                except (json.JSONDecodeError, KeyError, TypeError):
                    continue
                yield str(row.get("certificate_number")), document


CERT_COLUMNS = [
    "certificate_number", "uprn", "outward_code", "lodged_on", "sap_current", "sap_potential",
    "schema_type", "sap_version", "current_methodology", "dwelling_type", "built_form",
    "construction_age_band", "floor_area_m2", "tenure", "transaction_type", "mains_gas",
    "walls", "roof", "floor", "windows", "main_heating", "heating_controls", "hot_water",
    "lighting", "secondary_heating", "n_steps", "pv_kwp", "pv_battery_kwh", "pv_diverter",
]  # fmt: skip


def _cert_row(cert: Certificate) -> dict[str, object]:
    row = asdict(cert)
    row.pop("steps")
    row.pop("postcode")  # keep only the outward code
    row["outward_code"] = cert.outward_code
    row["n_steps"] = len(cert.steps)
    return {column: row.get(column) for column in CERT_COLUMNS}


def build_tables(path: Path, out_dir: Path, *, limit: int | None = None) -> dict[str, int]:
    """Parse a raw slice into certificates.parquet and steps.parquet (no addresses)."""
    out_dir.mkdir(parents=True, exist_ok=True)
    certs: list[dict[str, object]] = []
    steps: list[dict[str, object]] = []
    skipped = 0
    for number, document in iter_documents(path):
        try:
            cert = parse_certificate(document, number)
        except CertificateParseError:
            skipped += 1
            continue
        certs.append(_cert_row(cert))
        for s in cert.steps:
            step = asdict(s)
            step["certificate_number"] = number
            steps.append(step)
        if limit is not None and len(certs) >= limit:
            break
    pq.write_table(pa.Table.from_pylist(certs), out_dir / "certificates.parquet")
    pq.write_table(pa.Table.from_pylist(steps), out_dir / "steps.parquet")
    return {"certificates": len(certs), "steps": len(steps), "skipped": skipped}
