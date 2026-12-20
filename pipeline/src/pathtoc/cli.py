"""Command-line entry point: ``pathtoc --help``."""

from __future__ import annotations

import json
from dataclasses import asdict
from pathlib import Path

import typer

from pathtoc import __version__
from pathtoc.bulk import DATA_DIR, build_tables, download_slice
from pathtoc.epc import parse_certificate

app = typer.Typer(help="Path to C data pipeline.", no_args_is_help=True)
WEB_CORE_DIR = DATA_DIR.parent / "web" / "src" / "core"


@app.command()
def parse(path: Path) -> None:
    """Parse one certificate JSON file and print the normalised record."""
    payload = json.loads(path.read_text(encoding="utf-8"))
    typer.echo(json.dumps(asdict(parse_certificate(payload)), indent=2))


@app.command()
def sample(year: int, megabytes: int = 400) -> None:
    """Range-download the first MEGABYTES of one year from the bulk EPC file."""
    path = download_slice(year, megabytes)
    typer.echo(f"{path} ({path.stat().st_size // 2**20} MB)")


@app.command()
def build(year: int, limit: int | None = None) -> None:
    """Parse a downloaded slice into address-free Parquet tables under data/processed/YEAR."""
    raw = DATA_DIR / "raw" / f"certificates-{year}.deflate.part"
    stats = build_tables(raw, DATA_DIR / "processed" / str(year), limit=limit)
    typer.echo(json.dumps(stats))


@app.command()
def study(years: str = "2025,2026", snapshots: int = 20000) -> None:
    """Run the calibration and uplift analyses; write data/study/*."""
    from pathtoc.study import run  # pandas-heavy: imported only for this command  # noqa: PLC0415

    year_list = [int(y) for y in years.split(",") if y.strip()]
    summary = run(
        DATA_DIR,
        year_list,
        DATA_DIR / "study",
        snapshot_limit=snapshots,
        slopes_path=WEB_CORE_DIR / "uplift-slopes.json",
    )
    typer.echo(json.dumps(summary, indent=2, default=str))


@app.command()
def pairs(years: str = "2025,2026") -> None:
    """Export before/after certificate pairs for the planner backtest (no identifiers)."""
    from pathtoc.backtest import run  # noqa: PLC0415

    year_list = [int(y) for y in years.split(",") if y.strip()]
    stats = run(DATA_DIR, year_list, DATA_DIR / "study" / "backtest-pairs.json")
    typer.echo(json.dumps(stats))


@app.command()
def version() -> None:
    """Print the package version."""
    typer.echo(__version__)


if __name__ == "__main__":
    app()
