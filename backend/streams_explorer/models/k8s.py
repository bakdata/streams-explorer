from __future__ import annotations

from dataclasses import dataclass, field
from enum import StrEnum


@dataclass
class K8sConfig:
    id: str
    name: str
    input_topics: list[str] = field(default_factory=list)  # required for streaming app
    output_topic: str | None = None  # required for streaming app
    error_topic: str | None = None
    input_pattern: str | None = None
    labeled_input_topics: list[str] = field(default_factory=list)
    labeled_output_topics: list[str] = field(default_factory=list)
    labeled_input_patterns: list[str] = field(default_factory=list)
    extra: dict[str, str] = field(default_factory=dict)


class K8sDeploymentUpdateType(StrEnum):
    ADDED = "ADDED"
    MODIFIED = "MODIFIED"
    DELETED = "DELETED"


class K8sReason(StrEnum):
    UNKNOWN = "Unknown"

    # Container event reason list
    CREATED = "Created"
    STARTED = "Started"
    FAILED = "Failed"
    KILLING = "Killing"
    PREEMPTING = "Preempting"
    BACKOFF = "BackOff"
    EXCEEDEDGRACEPERIOD = "ExceededGracePeriod"

    # Image event reason list
    PULLING = "Pulling"
    PULLED = "Pulled"

    @staticmethod
    def from_str(reason: str) -> K8sReason | None:
        return K8sReason.__members__.get(reason.upper())
