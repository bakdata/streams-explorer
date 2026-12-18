from pathlib import Path

import pytest

from streams_explorer.core.config import settings
from streams_explorer.core.k8s_config_parser import (
    StreamsBootstrapArgsParser,
    StreamsBootstrapEnvParser,
)
from streams_explorer.k8s_config_parser import load_config_parser

config_parser_file = (
    "from streams_explorer.core.k8s_config_parser import StreamsBootstrapArgsParser"
)


class TestK8sConfigParser:
    @pytest.fixture(autouse=True)
    def setup_teardown(self):
        settings.plugins.path = str(Path.cwd() / "plugins")
        yield
        settings.plugins.path = "./plugins"

    def test_load_default(self):
        config_parser = load_config_parser()
        assert config_parser is StreamsBootstrapEnvParser

    def test_load_custom(self):
        path = Path(settings.plugins.path) / "config_parser.py"
        try:
            path.write_text(config_parser_file)

            config_parser = load_config_parser()
            assert config_parser is StreamsBootstrapArgsParser
        finally:
            path.unlink()
