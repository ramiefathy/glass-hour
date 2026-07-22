#!/usr/bin/env python3
"""WCAG contrast spot-audit for the Glass Hour's semantic text palette."""
from __future__ import annotations

from dataclasses import dataclass


def rgb(hex_color: str) -> tuple[int, int, int]:
    value = hex_color.lstrip('#')
    if len(value) != 6:
        raise ValueError(hex_color)
    return tuple(int(value[i:i+2], 16) for i in (0, 2, 4))


def channel(value: int) -> float:
    c = value / 255
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def luminance(color: str) -> float:
    r, g, b = rgb(color)
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)


def contrast(foreground: str, background: str) -> float:
    light, dark = sorted((luminance(foreground), luminance(background)), reverse=True)
    return (light + 0.05) / (dark + 0.05)


@dataclass(frozen=True)
class Check:
    name: str
    foreground: str
    background: str
    minimum: float = 4.5


CHECKS = [
    Check('Primary paper on base ink', '#f1ead8', '#050b0e'),
    Check('Primary paper on panel', '#f1ead8', '#071116'),
    Check('Dim paper on panel', '#c9c2b2', '#071116'),
    Check('Muted metadata on panel', '#9eaaa7', '#071116'),
    Check('Cyan status on panel', '#a4e2e8', '#071116'),
    Check('Brass status on panel', '#f0d28e', '#071116'),
    Check('Danger text on panel', '#ffd2d2', '#071116'),
    Check('Primary paper on soft panel', '#f1ead8', '#0c1b1f'),
    Check('Muted metadata on soft panel', '#9eaaa7', '#0c1b1f'),
    Check('Dark label on brass button', '#15120b', '#f0d28e'),
    Check('Skip-link ink on paper', '#071116', '#f1ead8'),
]


def main() -> None:
    failures: list[tuple[Check, float]] = []
    print('WCAG contrast spot-audit')
    for check in CHECKS:
        ratio = contrast(check.foreground, check.background)
        status = 'PASS' if ratio >= check.minimum else 'FAIL'
        print(f'{status:4}  {ratio:5.2f}:1  {check.name}')
        if status == 'FAIL':
            failures.append((check, ratio))
    if failures:
        raise SystemExit(f'{len(failures)} contrast checks failed')
    print(f'All {len(CHECKS)} semantic text combinations meet or exceed 4.5:1.')


if __name__ == '__main__':
    main()
