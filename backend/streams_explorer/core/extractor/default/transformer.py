import re
from abc import ABC, abstractmethod
from typing import Any

from pydantic import BaseModel, ConfigDict, Field, PrivateAttr


class RouterTransformerConfig(BaseModel, ABC):
    topics: list[str]

    @abstractmethod
    def transform_topic(self, topic: str) -> str: ...

    def get_routes(self) -> list[str]:
        return [self.transform_topic(topic) for topic in self.topics]


class RegexRouterTransformerConfig(RouterTransformerConfig):
    regex: str | None = None
    replacement: str

    _rx: re.Pattern[str] = PrivateAttr()

    def model_post_init(self, context: Any, /) -> None:
        if self.regex is not None:
            self._rx = re.compile(self.regex)
        self.replacement = self.replacement.replace("$", "\\")

    def transform_topic(self, topic: str) -> str:
        return self._rx.sub(self.replacement, topic, count=1)

    def get_routes(self) -> list[str]:
        if self.regex is not None:
            return super().get_routes()
        return [self.replacement]


class TimestampRouterTransformerConfig(RouterTransformerConfig):
    topic_format: str = Field(alias="topic.format")
    timestamp_format: str = Field(alias="timestamp.format")

    def transform_topic(self, topic: str) -> str:
        transformed_topic = self.topic_format
        transformed_topic = transformed_topic.replace("${topic}", topic)
        transformed_topic = transformed_topic.replace(
            "${timestamp}", "${" + self.timestamp_format + "}"
        )
        return transformed_topic


# Used as fallback for unknown transforms
class GenericTransformerConfig(RouterTransformerConfig):
    model_config = ConfigDict(extra="allow")

    def transform_topic(self, topic: str) -> str:
        return topic
