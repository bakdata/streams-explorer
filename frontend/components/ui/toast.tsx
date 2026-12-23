import { Toast } from "@base-ui/react/toast";
import type { NoticeType } from "./Notice";
import { NoticeIcon } from "./Notice";
import style from "./toast.module.css";

const manager = Toast.createToastManager();

const show = (type: NoticeType) => (description: string, timeout?: number) =>
  manager.add({
    type,
    description,
    timeout,
    priority: type === "error" ? "high" : "low",
  });

export const toast = {
  error: show("error"),
  warning: show("warning"),
  info: show("info"),
  close: (id: string) => manager.close(id),
};

const List = () =>
  Toast.useToastManager().toasts.map((item) => (
    <Toast.Root
      key={item.id}
      toast={item}
      className={style.toast}
      swipeDirection="up"
    >
      <Toast.Content className={style.content}>
        <NoticeIcon type={item.type as NoticeType} />
        <Toast.Description />
      </Toast.Content>
    </Toast.Root>
  ));

export const Toasts = () => (
  <Toast.Provider toastManager={manager}>
    <Toast.Portal>
      <Toast.Viewport className={style.viewport}>
        <List />
      </Toast.Viewport>
    </Toast.Portal>
  </Toast.Provider>
);
