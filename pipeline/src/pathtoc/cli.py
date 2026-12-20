"""Command-line entry point: ``pathtoc --help``."""

from __future__ import annotations

import json
from dataclasses import asdict
from pathlib import Path

import typer

from pathtoc import __version__
from pathtoc.epc import parse_certificate

app = typer.Typer(help="Path to C data pipeline.", no_args_is_help=True)


@app.command()
def parse(path: Path) -> None:
    """Parse one certificate JSON file and print the normalised record."""
    payload = json.loads(path.read_text(encoding="utf-8"))
    typer.echo(json.dumps(asdict(parse_certificate(payload)), indent=2))


@app.command()
def version() -> None:
    """Print the package version."""
    typer.echo(__version__)


if __name__ == "__main__":
    app()
