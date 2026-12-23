import { CircleAlert, Info, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import style from "./Notice.module.css";

const icons = { error: CircleAlert, warning: TriangleAlert, info: Info };

export type NoticeType = keyof typeof icons;

export const NoticeIcon = ({ type }: { type: NoticeType }) => {
  const Icon = icons[type];
  return <Icon size={16} className={style.icon} data-type={type} />;
};

interface NoticeProps {
  type: NoticeType;
  children: ReactNode;
  "data-testid"?: string;
}

const Notice = ({ type, children, ...props }: NoticeProps) => (
  <div className={style.notice} role="status" {...props}>
    <NoticeIcon type={type} />
    {children}
  </div>
);

export default Notice;
