from pathlib import Path

import pytest

from streams_explorer.core.config import Settings


def plugin_settings(settings: Settings) -> dict:
    return (settings.model_extra or {})["mytool"]


def test_plugin_keys_from_env(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("SE_MYTOOL__url", "http://mytool")
    monkeypatch.setenv("SE_MYTOOL__retries", "3")
    monkeypatch.setenv("SE_KAFKACONNECT__update_interval", "60")

    settings = Settings()

    assert plugin_settings(settings) == {"url": "http://mytool", "retries": 3}
    assert settings.kafkaconnect.update_interval == 60


def test_nested_plugin_key_overrides_whole_value(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("SE_MYTOOL__url", "http://override")
    monkeypatch.setenv("SE_MYTOOL", '{"url": "http://default", "retries": 3}')

    assert plugin_settings(Settings()) == {"url": "http://override", "retries": 3}


def test_plugin_keys_from_dotenv(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    monkeypatch.chdir(tmp_path)
    (tmp_path / "settings.yaml").write_text(
        (Path(__file__).parents[1] / "settings.yaml").read_text()
    )
    (tmp_path / ".env").write_text("SE_MYTOOL__url=http://mytool\n")

    assert plugin_settings(Settings()) == {"url": "http://mytool"}
