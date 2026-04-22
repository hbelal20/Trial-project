/**
 * Fixes numbering format in text to ensure each point starts on a new line with paragraph spacing.
 */
export function fixNumberingFormat(text: string): string {
  if (!text) return text;

  let fixed = text;

  // 1. Ensure numbering at the start of a line has a preceding newline if it's not already there
  // This handles cases like "text. ১। ..."
  
  // Bengali numbering fix: (punctuation/space) -> (newline)(newline)(number)(dari)
  fixed = fixed.replace(/([।!?.]|\s)\s*([০-৯]+[।])/g, '$1\n\n$2');
  
  // English numbering fix: (punctuation/space) -> (newline)(newline)(number)(period)
  fixed = fixed.replace(/([।!?.]|\s)\s*([0-9]+\.)/g, '$1\n\n$2');

  // 2. Ensure numbering at the start of the text doesn't have extra newlines
  fixed = fixed.replace(/^\n+([০-৯]+[।]|[0-9]+\.)/g, '$1');

  // 3. Clean up multiple newlines
  fixed = fixed.replace(/\n{3,}/g, '\n\n');

  return fixed;
}
