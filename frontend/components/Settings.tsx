import { SettingOutlined } from "@ant-design/icons";
import { Button, Popover, Segmented, Switch } from "antd";
import type { ThemeMode } from "../lib/theme";
import { useTheme } from "../lib/theme";
import style from "./Settings.module.css";

export interface SettingsProps {
  animate: boolean;
  setAnimate: (animate: boolean) => void;
  refreshInterval: number;
  setRefreshInterval: (seconds: number) => void;
}

const THEMES: { value: ThemeMode; label: string }[] = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

const INTERVALS = [
  { value: 0, label: "Off" },
  { value: 10, label: "10s" },
  { value: 30, label: "30s" },
  { value: 60, label: "60s" },
];

const Settings = ({
  animate,
  setAnimate,
  refreshInterval,
  setRefreshInterval,
}: SettingsProps) => {
  const { mode, setMode } = useTheme();
  return (
    <Popover
      trigger="click"
      placement="bottomRight"
      content={
        <div className={style.settings}>
          <span>Theme</span>
          <Segmented
            aria-label="Theme"
            options={THEMES}
            value={mode}
            onChange={setMode}
          />
          <span>Refresh metrics</span>
          <Segmented
            aria-label="Refresh metrics"
            options={INTERVALS}
            value={refreshInterval}
            onChange={setRefreshInterval}
          />
          <span>Animate data flow</span>
          <Switch
            data-testid="animate"
            aria-label="Animate data flow"
            checked={animate}
            onChange={setAnimate}
          />
        </div>
      }
    >
      <Button
        type="text"
        data-testid="settings-button"
        aria-label="Settings"
        icon={<SettingOutlined />}
      />
    </Popover>
  );
};

export default Settings;
