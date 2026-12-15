from enum import StrEnum


class NodeTypesEnum(StrEnum):
    STREAMING_APP = "streaming-app"
    CONNECTOR = "connector"
    TOPIC = "topic"
    ERROR_TOPIC = "error-topic"
    SINK_SOURCE = "sink/source"
