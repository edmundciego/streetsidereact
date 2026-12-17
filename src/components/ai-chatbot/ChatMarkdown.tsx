import { Box, Typography } from "@mui/material";
import type { ReactNode } from "react";

type MarkdownBlock =
  | { type: "heading"; level: number; text: string }
  | { type: "paragraph"; lines: string[] }
  | { type: "list"; ordered: boolean; items: string[] };

const parseBlocks = (source: string): MarkdownBlock[] => {
  const blocks: MarkdownBlock[] = [];
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  let paragraph: string[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;

  const flushParagraph = () => {
    if (paragraph.length) {
      blocks.push({ type: "paragraph", lines: paragraph });
      paragraph = [];
    }
  };
  const flushList = () => {
    if (list) {
      blocks.push({ type: "list", ...list });
      list = null;
    }
  };

  for (const line of lines) {
    if (!line.trim()) {
      flushParagraph();
      flushList();
      continue;
    }

    const heading = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(line);
    if (heading) {
      flushParagraph();
      flushList();
      blocks.push({
        type: "heading",
        level: heading[1].length,
        text: heading[2],
      });
      continue;
    }

    const listItem = /^\s*(?:([-+*•])|(\d+)[.)])\s+(.+)$/.exec(line);
    if (listItem) {
      flushParagraph();
      const ordered = Boolean(listItem[2]);
      if (list && list.ordered !== ordered) flushList();
      if (!list) list = { ordered, items: [] };
      list.items.push(listItem[3]);
      continue;
    }

    flushList();
    paragraph.push(line);
  }

  flushParagraph();
  flushList();
  return blocks;
};

const renderInline = (text: string): ReactNode[] => {
  const nodes: ReactNode[] = [];
  const tokenPattern =
    /(\*\*[^*\n]+?\*\*|__[^_\n]+?__|`[^`\n]+`|\*[^*\n]+?\*|_[^_\n]+?_)/g;
  let cursor = 0;
  let index = 0;

  for (const match of text.matchAll(tokenPattern)) {
    const token = match[0];
    const start = match.index ?? 0;
    if (start > cursor) nodes.push(text.slice(cursor, start));

    const isStrong = token.startsWith("**") || token.startsWith("__");
    const isCode = token.startsWith("`");
    const content = token.slice(isStrong ? 2 : 1, isStrong ? -2 : -1);
    const key = `inline-${index++}`;

    if (isStrong) {
      nodes.push(<strong key={key}>{renderInline(content)}</strong>);
    } else if (isCode) {
      nodes.push(
        <Box
          component="code"
          key={key}
          sx={{
            px: 0.375,
            borderRadius: 0.5,
            backgroundColor: "action.hover",
            fontFamily: "monospace",
            fontSize: "0.92em",
          }}
        >
          {content}
        </Box>
      );
    } else {
      nodes.push(<em key={key}>{renderInline(content)}</em>);
    }

    cursor = start + token.length;
  }

  if (cursor < text.length) nodes.push(text.slice(cursor));
  return nodes;
};

interface ChatMarkdownProps {
  content: string;
}

const ChatMarkdown = ({ content }: ChatMarkdownProps) => {
  const blocks = parseBlocks(content);

  return (
    <Box
      component="div"
      data-testid="assistant-markdown"
      sx={{
        display: "flex",
        flexDirection: "column",
        gap: 0.5,
        lineHeight: 1.45,
      }}
    >
      {blocks.map((block, index) => {
        if (block.type === "heading") {
          const headingTag = `h${block.level}` as
            | "h1"
            | "h2"
            | "h3"
            | "h4"
            | "h5"
            | "h6";
          return (
            <Typography
              key={`heading-${index}`}
              component={headingTag}
              fontSize={block.level <= 2 ? 14 : 13.5}
              fontWeight={700}
              lineHeight={1.35}
              sx={{ m: 0, mt: index === 0 ? 0 : 0.25 }}
            >
              {renderInline(block.text)}
            </Typography>
          );
        }

        if (block.type === "paragraph") {
          return (
            <Typography
              key={`paragraph-${index}`}
              component="p"
              fontSize={13.5}
              lineHeight={1.45}
              sx={{ m: 0, whiteSpace: "normal" }}
            >
              {block.lines.map((line, lineIndex) => (
                <span key={`line-${lineIndex}`}>
                  {lineIndex > 0 && <br />}
                  {renderInline(line)}
                </span>
              ))}
            </Typography>
          );
        }

        const ListTag = block.ordered ? "ol" : "ul";
        return (
          <Box
            key={`list-${index}`}
            component={ListTag}
            sx={{
              m: 0,
              pl: 2.5,
              fontSize: 13.5,
              lineHeight: 1.45,
              "& li + li": { mt: 0.25 },
            }}
          >
            {block.items.map((item, itemIndex) => (
              <Box component="li" key={`item-${itemIndex}`}>
                {renderInline(item)}
              </Box>
            ))}
          </Box>
        );
      })}
    </Box>
  );
};

export default ChatMarkdown;
