import copy from "copy-to-clipboard";
import { Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";
import button from "./ui/Button.module.css";

interface CopyButtonProps {
  label: string;
  text: string | undefined;
  size?: number;
  className?: string;
}

const CopyButton = (
  { label, text, size = 12, className = "" }: CopyButtonProps
) => {
  const [isCopied, setIsCopied] = useState(false);

  useEffect(() => {
    if (!isCopied) return;
    const timeout = setTimeout(() => setIsCopied(false), 1500);
    return () => clearTimeout(timeout);
  }, [isCopied]);

  const Icon = isCopied ? Check : Copy;
  return (
    <button
      type="button"
      className={`${button.button} ${button.icon} ${className}`}
      aria-label={isCopied ? "Copied" : label}
      title={label}
      disabled={!text}
      onClick={() => setIsCopied(copy(text!))}
    >
      <Icon size={size} />
    </button>
  );
};

export default CopyButton;
