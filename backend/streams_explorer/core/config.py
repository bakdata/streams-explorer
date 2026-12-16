import json
from typing import Annotated, Any, Self

from pydantic import AfterValidator, BaseModel, Field, model_validator
from pydantic_settings import (
    BaseSettings,
    DotEnvSettingsSource,
    EnvSettingsSource,
    PydanticBaseSettingsSource,
    SettingsConfigDict,
    YamlConfigSettingsSource,
)

APP_NAME = "Streams Explorer"
API_PREFIX = "/api"

type InfoList = list[dict[str, str]]


def sort_displayed_information(lst: InfoList) -> InfoList:
    return sorted(lst, key=lambda k: str.casefold(k["name"]))


DisplayedInformation = Annotated[InfoList, AfterValidator(sort_displayed_information)]


class InputPatternTopicsSettings(BaseModel):
    all: bool
    pipelines: bool


class GraphResolveSettings(BaseModel):
    input_pattern_topics: InputPatternTopicsSettings


class GraphSettings(BaseModel):
    update_interval: int
    layout_arguments: str
    pipeline_distance: int
    resolve: GraphResolveSettings


class K8sDeploymentSettings(BaseModel):
    cluster: bool
    context: str | None = None
    namespaces: list[str]


class K8sContainersSettings(BaseModel):
    ignore: list[dict[str, str]] = []


class K8sPipelineSettings(BaseModel):
    label: str


class K8sSettings(BaseModel):
    deployment: K8sDeploymentSettings
    consumer_group_annotation: str
    containers: K8sContainersSettings = Field(default_factory=K8sContainersSettings)
    displayed_information: DisplayedInformation = []
    labels: list[str]
    pipeline: K8sPipelineSettings


class TopicNamesCacheSettings(BaseModel):
    ttl: int = 3600


class KafkaSettings(BaseModel):
    enable: bool = False
    config: dict[str, Any] = {}
    displayed_information: DisplayedInformation = []
    topic_names_cache: TopicNamesCacheSettings = Field(
        default_factory=TopicNamesCacheSettings
    )

    @model_validator(mode="after")
    def check_bootstrap_servers(self) -> Self:
        if self.enable and not isinstance(self.config.get("bootstrap.servers"), str):
            msg = "kafka.config.bootstrap.servers is required when Kafka is enabled"
            raise ValueError(msg)
        return self


class NodeInfoSettings(BaseModel):
    cache_ttl: int


class KafkaConnectSettings(BaseModel):
    url: str | None = None
    update_interval: int = 300
    displayed_information: DisplayedInformation = []


class SchemaRegistrySettings(BaseModel):
    url: str | None = None


class PrometheusSettings(BaseModel):
    url: str


class GrafanaDashboardsSettings(BaseModel):
    topics: str | None = None
    consumergroups: str | None = None


class GrafanaSettings(BaseModel):
    enable: bool = False
    url: str | None = None
    dashboards: GrafanaDashboardsSettings = Field(
        default_factory=GrafanaDashboardsSettings
    )


class AkhqSettings(BaseModel):
    enable: bool = False
    url: str | None = None
    cluster: str | None = None
    connect: str | None = None


class LinkProviderSettings(BaseModel):
    enable: bool = False
    url: str | None = None


class EsIndexSettings(BaseModel):
    url: str | None = None


class PluginExtractorsSettings(BaseModel):
    default: bool


class PluginSettings(BaseModel):
    path: str
    extractors: PluginExtractorsSettings


def _decode(value: str) -> Any:
    try:
        return json.loads(value)
    except json.JSONDecodeError:
        return value


def _add_plugin_keys(source: EnvSettingsSource, data: dict[str, Any]) -> dict[str, Any]:
    prefix = source.env_prefix.lower()
    delimiter = source.env_nested_delimiter or "__"
    paths = [
        (name.removeprefix(prefix).split(delimiter), value)
        for name, value in source.env_vars.items()
        if value is not None and name.startswith(prefix)
    ]
    # whole values first, so nested variables override their keys
    for path, value in sorted(paths, key=lambda p: len(p[0])):
        if path[0] in source.settings_cls.model_fields:
            continue
        *parents, leaf = path
        node = data
        for part in parents:
            child = node.get(part)
            if not isinstance(child, dict):
                child = node[part] = {}
            node = child
        node[leaf] = _decode(value)
    return data


class PluginEnvSettingsSource(EnvSettingsSource):
    def __call__(self) -> dict[str, Any]:
        return _add_plugin_keys(self, super().__call__())


class PluginDotEnvSettingsSource(DotEnvSettingsSource):
    def __call__(self) -> dict[str, Any]:
        return _add_plugin_keys(self, super().__call__())


class Settings(BaseSettings):
    # plugins can read their own top-level keys, also from SE_ variables
    model_config = SettingsConfigDict(
        env_prefix="se_",
        env_nested_delimiter="__",
        env_file=".env",
        dotenv_filtering="only_existing",
        yaml_file="settings.yaml",
        extra="allow",
    )

    graph: GraphSettings
    k8s: K8sSettings
    kafka: KafkaSettings = Field(default_factory=KafkaSettings)
    node_info: NodeInfoSettings
    kafkaconnect: KafkaConnectSettings = Field(default_factory=KafkaConnectSettings)
    schemaregistry: SchemaRegistrySettings = Field(
        default_factory=SchemaRegistrySettings
    )
    prometheus: PrometheusSettings
    grafana: GrafanaSettings = Field(default_factory=GrafanaSettings)
    akhq: AkhqSettings = Field(default_factory=AkhqSettings)
    redpanda_console: LinkProviderSettings = Field(default_factory=LinkProviderSettings)
    kibanalogs: LinkProviderSettings = Field(default_factory=LinkProviderSettings)
    loki: LinkProviderSettings = Field(default_factory=LinkProviderSettings)
    esindex: EsIndexSettings = Field(default_factory=EsIndexSettings)
    plugins: PluginSettings

    @model_validator(mode="after")
    def check_exclusive_providers(self) -> Self:
        if self.akhq.enable and self.redpanda_console.enable:
            msg = "Enable either AKHQ or Redpanda Console as message viewer"
            raise ValueError(msg)
        if self.kibanalogs.enable and self.loki.enable:
            msg = "Enable either Kibana or Loki as logging provider"
            raise ValueError(msg)
        return self

    @classmethod
    def settings_customise_sources(
        cls,
        settings_cls: type[BaseSettings],
        init_settings: PydanticBaseSettingsSource,
        env_settings: PydanticBaseSettingsSource,
        dotenv_settings: PydanticBaseSettingsSource,
        file_secret_settings: PydanticBaseSettingsSource,
    ) -> tuple[PydanticBaseSettingsSource, ...]:
        return (
            init_settings,
            PluginEnvSettingsSource(settings_cls),
            PluginDotEnvSettingsSource(settings_cls),
            YamlConfigSettingsSource(settings_cls),
        )


settings = Settings()
