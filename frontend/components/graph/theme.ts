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
    unknown: "#646971",
    running: "#4ea06e",
    paused: "#767b83",
    failed: "#f07f77",
    topic: "#5c7bad",
    "error-topic": "#535861",
    connector: "#7f6eaf",
    other: "#6a7587",
  },
  edge: "#4d535d",
  activeEdge: "#59729b",
  arrow: "#828d9f",
  dot: "#7aa5ec",
  text: "#dde0e4",
  halo: "#181b1fee",
  outline: "#dde0e4",
  failed: "#f07f77",
  failedMark: "#181b1f",
  failedText: "#f07f77",
  failedGlow: "#f07f7733",
};
