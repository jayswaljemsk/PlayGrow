/** The opening sentence of a passage. "e.g." and "i.e." do not end a sentence. */
export function firstSentence(text: string): string {
  const match = text.match(/^.*?(?<!\be\.g)(?<!\bi\.e)[.!?]["”’*)]*(?=\s|$)/s);
  return match ? match[0] : text;
}
