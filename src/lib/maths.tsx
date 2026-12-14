import katex from "katex";
import "katex/dist/katex.min.css";

// Renders text with $...$ (inline) and $$...$$ (display) maths.
export const Maths = ({ text }: { text: string }) => {
  const parts = text.split(/(\$\$[\s\S]+?\$\$|\$[^$]+?\$)/g);
  return (
    <span>
      {parts.map((part, i) => {
        if (part.startsWith("$$")) {
          return <span key={i} dangerouslySetInnerHTML={{ __html: katex.renderToString(part.slice(2, -2), { displayMode: true, throwOnError: false }) }} />;
        }
        if (part.startsWith("$")) {
          return <span key={i} dangerouslySetInnerHTML={{ __html: katex.renderToString(part.slice(1, -1), { throwOnError: false }) }} />;
        }
        return <span key={i}>{part}</span>;
      })}
    </span>
  );
};
