import logging
import re
from typing import Any


SECRET_PATTERN = re.compile(
    r"(aws_secret_access_key|secret_key|password|token|authorization|bearer)\s*[:=]\s*[^\s,;]+",
    re.IGNORECASE,
)


class SecretRedactingFilter(logging.Filter):
    """Redacts sensitive credentials and bearer tokens from log records."""

    def filter(self, record: logging.LogRecord) -> bool:
        if isinstance(record.msg, str):
            record.msg = SECRET_PATTERN.sub(r"\1=[REDACTED]", record.msg)
        if record.args:
            sanitized: list[Any] = []
            for arg in record.args:
                if isinstance(arg, str):
                    sanitized.append(SECRET_PATTERN.sub(r"\1=[REDACTED]", arg))
                else:
                    sanitized.append(arg)
            record.args = tuple(sanitized)
        return True


def configure_logging(level: str = "INFO") -> logging.Logger:
    logger = logging.getLogger("intellicost")
    if not logger.handlers:
        handler = logging.StreamHandler()
        formatter = logging.Formatter(
            "%(asctime)s | %(levelname)s | %(name)s | %(message)s"
        )
        handler.setFormatter(formatter)
        handler.addFilter(SecretRedactingFilter())
        logger.addHandler(handler)
    logger.setLevel(getattr(logging, level.upper(), logging.INFO))
    return logger


logger = configure_logging()
