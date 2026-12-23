export interface GraphTheme {
  nodes: Record<string, string>;
  edge: string;
  activeEdge: string;
  arrow: string;
  dot: string;
  text: string;
  halo: string;
  outline: string;
  failed: string;
  failedText: string;
  failedMark: string;
  failedGlow: string;
}

export const lightTheme: GraphTheme = {
  nodes: {
    unknown: "#c5cbd5",
    running: "#3dab6d",
    paused: "#a3aab5",
    failed: "#d92d20",
    topic: "#a9bfdf",
    "error-topic": "#d8dee7",
    connector: "#a994dd",
    other: "#8fa0b8",
  },
  edge: "#c3cad4",
  activeEdge: "#8fa9cc",
  arrow: "#8595aa",
  dot: "#2f6fed",
  text: "#14181f",
  halo: "#f7f8faee",
  outline: "#14181f",
  failed: "#d92d20",
  failedText: "#d92d20",
  failedMark: "#ffffff",
  failedGlow: "#d92d202e",
};

export const darkTheme: GraphTheme = {
  nodes: {
    unknown: "#4b5565",
    running: "#37965d",
    paused: "#6b7280",
    failed: "#f97066",
    topic: "#41608f",
    "error-topic": "#343d4d",
    connector: "#6b55a8",
    other: "#5b6b82",
  },
  edge: "#3d4757",
  activeEdge: "#4d6c99",
  arrow: "#6f7f96",
  dot: "#6ea2ff",
  text: "#e8ebf0",
  halo: "#0d1015ee",
  outline: "#ffffff",
  failed: "#f97066",
  failedText: "#f97066",
  failedMark: "#0d1015",
  failedGlow: "#f9706640",
};
