import type { ReactNode } from 'react';

interface FormattedChatMessageProps {
  text: string;
  isUser?: boolean;
}

type MessageBlock =
  | { type: 'heading'; content: string }
  | { type: 'paragraph'; content: string }
  | { type: 'bullet-list'; items: Array<{ content: string; nested: boolean }> }
  | { type: 'numbered-list'; items: Array<{ num: string; content: string }> };

function renderInlineTokens(raw: string): ReactNode[] {
  const tokens: ReactNode[] = [];
  // Match `code`, **bold**, or *italic* safely without raw HTML injection
  const pattern = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*\n]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = pattern.exec(raw)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(raw.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('`') && token.endsWith('`')) {
      tokens.push(
        <code
          key={`code-${keyIdx++}`}
          className="font-mono text-[12px] font-medium text-[#154A8A] bg-blue-50 border border-blue-200/70 px-1.5 py-0.5 rounded-md align-baseline"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      tokens.push(
        <strong key={`bold-${keyIdx++}`} className="font-semibold text-[#0B1A33]">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      tokens.push(
        <em key={`em-${keyIdx++}`} className="italic text-slate-800">
          {token.slice(1, -1)}
        </em>
      );
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < raw.length) {
    tokens.push(raw.slice(lastIndex));
  }

  return tokens;
}

function parseStructuredBlocks(text: string): MessageBlock[] {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const blocks: MessageBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Markdown heading (## Title / ### Title)
    const hashHeading = trimmed.match(/^#{1,4}\s+(.+)$/);
    if (hashHeading) {
      blocks.push({
        type: 'heading',
        content: hashHeading[1].replace(/^\*\*|\*\*$/g, '').trim(),
      });
      i++;
      continue;
    }

    // Standalone bold subheading line: e.g., **Paket Ekonomis:** or **1. Paket Ekonomis**
    const boldHeading = trimmed.match(/^\*\*([^*]{2,90})\*\*:?$/);
    if (boldHeading) {
      blocks.push({
        type: 'heading',
        content: boldHeading[1].replace(/:$/, '').trim(),
      });
      i++;
      continue;
    }

    // Bullet list item (- , * , • )
    if (/^\s*[-*•]\s+/.test(rawLine)) {
      const items: Array<{ content: string; nested: boolean }> = [];
      while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i])) {
        const leadingSpaces = lines[i].match(/^(\s*)/)?.[1].length ?? 0;
        const content = lines[i].replace(/^\s*[-*•]\s+/, '').trim();
        if (content) {
          items.push({ content, nested: leadingSpaces >= 2 });
        }
        i++;
      }
      if (items.length > 0) {
        blocks.push({ type: 'bullet-list', items });
      }
      continue;
    }

    // Numbered list item (1. , 2. , ...)
    if (/^\s*\d+[.)]\s+/.test(rawLine)) {
      const items: Array<{ num: string; content: string }> = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) {
        const numMatch = lines[i].match(/^\s*(\d+)[.)]\s+(.+)$/);
        if (numMatch) {
          items.push({ num: numMatch[1], content: numMatch[2].trim() });
        }
        i++;
      }
      if (items.length > 0) {
        blocks.push({ type: 'numbered-list', items });
      }
      continue;
    }

    // Regular paragraph: gather consecutive plain lines until blank line or structured element
    const paragraphLines: string[] = [trimmed];
    i++;
    while (i < lines.length) {
      const nextRaw = lines[i];
      const nextTrimmed = nextRaw.trim();
      if (
        !nextTrimmed ||
        /^#{1,4}\s+/.test(nextTrimmed) ||
        /^\*\*([^*]{2,90})\*\*:?$/.test(nextTrimmed) ||
        /^\s*[-*•]\s+/.test(nextRaw) ||
        /^\s*\d+[.)]\s+/.test(nextRaw)
      ) {
        break;
      }
      paragraphLines.push(nextTrimmed);
      i++;
    }
    blocks.push({ type: 'paragraph', content: paragraphLines.join(' ') });
  }

  return blocks;
}

export function FormattedChatMessage({ text, isUser = false }: FormattedChatMessageProps) {
  if (isUser) {
    return (
      <p className="font-sans text-[13.5px] sm:text-[14px] font-normal leading-[1.6] tracking-[-0.005em] whitespace-pre-line break-words">
        {text}
      </p>
    );
  }

  const blocks = parseStructuredBlocks(text);

  return (
    <div className="font-sans text-[13.5px] sm:text-[14px] font-normal leading-[1.68] tracking-[-0.005em] text-slate-700 space-y-2.5 break-words tabular-nums">
      {blocks.map((block, idx) => {
        if (block.type === 'heading') {
          return (
            <h4
              key={`h-${idx}`}
              className="font-bold text-[13.5px] sm:text-[14px] text-[#0B1A33] leading-snug tracking-tight pt-1 first:pt-0"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {renderInlineTokens(block.content)}
            </h4>
          );
        }

        if (block.type === 'bullet-list') {
          return (
            <ul key={`ul-${idx}`} className="space-y-1.5">
              {block.items.map((item, itemIdx) => (
                <li
                  key={`li-${itemIdx}`}
                  className={`flex items-start gap-2.5 ${item.nested ? 'pl-4' : ''}`}
                >
                  <span
                    aria-hidden="true"
                    className={`shrink-0 mt-[9px] rounded-full ${
                      item.nested
                        ? 'w-1.5 h-1.5 border border-[#1B5DA8] bg-white'
                        : 'w-1.5 h-1.5 bg-[#1B5DA8]'
                    }`}
                  />
                  <span className="flex-1 min-w-0">{renderInlineTokens(item.content)}</span>
                </li>
              ))}
            </ul>
          );
        }

        if (block.type === 'numbered-list') {
          return (
            <ol key={`ol-${idx}`} className="space-y-2">
              {block.items.map((item, itemIdx) => (
                <li key={`oli-${itemIdx}`} className="flex items-start gap-2.5">
                  <span className="min-w-[20px] h-5 px-1 rounded-md bg-[#EFF6FF] border border-[#BFDBFE]/80 text-[#1B5DA8] text-[11px] font-bold inline-flex items-center justify-center shrink-0 mt-[2px] tabular-nums">
                    {item.num}
                  </span>
                  <span className="flex-1 min-w-0">{renderInlineTokens(item.content)}</span>
                </li>
              ))}
            </ol>
          );
        }

        return (
          <p key={`p-${idx}`} className="text-slate-700">
            {renderInlineTokens(block.content)}
          </p>
        );
      })}
    </div>
  );
}
