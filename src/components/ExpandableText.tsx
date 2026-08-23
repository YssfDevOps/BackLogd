import { useState } from 'react';
import { normalizeWhitespace, truncateAtWord } from '../utils/text';

interface Props {
  text: string;
  /** Character budget before the text is collapsed. */
  collapsedChars?: number;
  className?: string;
}

/** Shows long text collapsed with a "See more / See less" toggle. */
export function ExpandableText({ text, collapsedChars = 280, className }: Props) {
  const [expanded, setExpanded] = useState(false);
  const clean = normalizeWhitespace(text);
  const needsToggle = clean.length > collapsedChars;
  const shown = expanded || !needsToggle ? clean : truncateAtWord(clean, collapsedChars);

  return (
    <div className={className}>
      {shown}
      {needsToggle && (
        <button
          type="button"
          className="link-btn"
          aria-expanded={expanded}
          onClick={() => setExpanded((v) => !v)}
        >
          {expanded ? 'See less' : 'See more'}
        </button>
      )}
    </div>
  );
}
