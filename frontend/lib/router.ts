import { useEffect, useMemo, useState } from "react";

const push = (url: string) => {
  window.history.pushState(null, "", url);
  window.dispatchEvent(new PopStateEvent("popstate"));
};

const reload = () => window.location.reload();

export const useRouter = () => {
  const [search, setSearch] = useState(window.location.search);

  useEffect(() => {
    const update = () => setSearch(window.location.search);
    update();
    window.addEventListener("popstate", update);
    return () => window.removeEventListener("popstate", update);
  }, []);

  const query = useMemo<Record<string, string | undefined>>(
    () => Object.fromEntries(new URLSearchParams(search)),
    [search]
  );

  return { query, push, reload };
};
