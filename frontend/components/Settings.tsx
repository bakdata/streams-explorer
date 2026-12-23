import { Popover } from "@base-ui/react/popover";
import { Settings2 } from "lucide-react";
import type { ThemeMode } from "../lib/theme";
import { useTheme } from "../lib/theme";
import style from "./Settings.module.css";
import IconButton from "./ui/IconButton";
import popup from "./ui/Popup.module.css";
import Segmented from "./ui/Segmented";
import Switch from "./ui/Switch";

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
    <Popover.Root>
      <Popover.Trigger
        render={
          <IconButton label="Settings" data-testid="settings-button">
            <Settings2 size={16} />
          </IconButton>
        }
      />
      <Popover.Portal>
        <Popover.Positioner
          className={popup.positioner}
          align="end"
          sideOffset={6}
          collisionPadding={12}
        >
          <Popover.Popup
            className={`${popup.popup} ${style.settings}`}
            aria-label="Settings"
          >
            <span>Theme</span>
            <Segmented
              label="Theme"
              options={THEMES}
              value={mode}
              onChange={setMode}
            />
            <span>Refresh metrics</span>
            <Segmented
              label="Refresh metrics"
              options={INTERVALS}
              value={refreshInterval}
              onChange={setRefreshInterval}
            />
            <span>Animate data flow</span>
            <Switch
              data-testid="animate"
              aria-label="Animate data flow"
              checked={animate}
              onCheckedChange={setAnimate}
            />
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
};

export default Settings;
