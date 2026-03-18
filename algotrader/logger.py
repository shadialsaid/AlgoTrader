"""Structured logging setup using loguru."""

import sys
from pathlib import Path

from loguru import logger

from algotrader.config import settings


def setup_logging() -> None:
    logger.remove()  # remove default handler

    fmt = (
        "<green>{time:YYYY-MM-DD HH:mm:ss}</green> | "
        "<level>{level: <8}</level> | "
        "<cyan>{name}</cyan>:<cyan>{line}</cyan> — <level>{message}</level>"
    )

    logger.add(sys.stderr, level=settings.log_level, format=fmt, colorize=True)

    log_path = Path(settings.log_file)
    log_path.parent.mkdir(parents=True, exist_ok=True)
    logger.add(
        log_path,
        level=settings.log_level,
        format=fmt,
        rotation="1 day",
        retention="30 days",
        compression="gz",
    )


setup_logging()

__all__ = ["logger"]
