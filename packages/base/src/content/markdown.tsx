import ReactMarkdown from "react-markdown";
import type { Components } from "react-markdown";

import { useHeadingLevel } from "./heading.js";
import type { HeadingLevel } from "./heading.js";
import { Prose } from "./prose.js";
import type { ProseProps } from "./prose.js";

export type MarkdownProps = Omit<
  ProseProps,
  "children" | "dangerouslySetInnerHTML"
> & {
  content: string;
};

type MarkdownHeading = NonNullable<Components["h1"]>;

const remapHeading = (
  base: HeadingLevel,
  level: HeadingLevel
): MarkdownHeading =>
  function MarkdownHeading({ node: _node, ...props }) {
    const Tag = `h${Math.min(base + level - 1, 6)}` as `h${HeadingLevel}`;
    return <Tag {...props} />;
  };

const headingComponents = (base: HeadingLevel): Components => ({
  h1: remapHeading(base, 1),
  h2: remapHeading(base, 2),
  h3: remapHeading(base, 3),
  h4: remapHeading(base, 4),
  h5: remapHeading(base, 5),
  h6: remapHeading(base, 6),
});

const headingsByLevel = {
  1: headingComponents(1),
  2: headingComponents(2),
  3: headingComponents(3),
  4: headingComponents(4),
  5: headingComponents(5),
  6: headingComponents(6),
};

export const Markdown = ({ content, ...props }: MarkdownProps) => {
  const headingLevel = useHeadingLevel();
  return (
    <Prose {...props}>
      <ReactMarkdown components={headingsByLevel[headingLevel]} skipHtml>
        {content}
      </ReactMarkdown>
    </Prose>
  );
};
