export type BotEmoteId =
  | 'happy'
  | 'wave'
  | 'love'
  | 'excited'
  | 'wink'
  | 'cool'
  | 'think'
  | 'shocked'
  | 'cry';

export const EMOTE_CYCLE: BotEmoteId[] = [
  'wave',
  'love',
  'excited',
  'wink',
  'cool',
  'think',
  'shocked',
  'cry',
  'happy'
];

export interface GuideAction {
  target: string;
  label: string;
}

export interface GuideHistoryTurn {
  role: 'user' | 'model';
  text: string;
}

export interface GuideAttachment {
  base64: string;
  mimeType: string;
}

export interface GuideReply {
  text: string;
  action?: GuideAction;
  emote?: BotEmoteId;
}

/** Strips complete or trailing incomplete [[NAV:...]] / [[EMOTE:...]] tokens during SSE streaming. */
export function stripIncompleteOrFullTags(raw: string): string {
  return raw
    .replace(/\[\[NAV:[^\]]*\]\]/gi, '')
    .replace(/\[\[EMOTE:[^\]]*\]\]/gi, '')
    .replace(/\[\[[^\]]*$/g, '')
    .trim();
}

/** Parses clean prose, navigation target/label, and valid OrangeBot emote out of streamed model text. */
export function parseStructuredTags(raw: string): {
  cleanText: string;
  action?: GuideAction;
  emote?: BotEmoteId;
} {
  let cleanText = raw.trim();
  let action: GuideAction | undefined;
  let emote: BotEmoteId | undefined;

  const navMatch = cleanText.match(/\[\[NAV:([^|\]]+)\|([^\]]+)\]\]/i);
  if (navMatch) {
    action = {
      target: navMatch[1].trim(),
      label: navMatch[2].trim()
    };
    cleanText = cleanText.replace(navMatch[0], '').trim();
  }

  const emoteMatch = cleanText.match(/\[\[EMOTE:([^\]]+)\]\]/i);
  if (emoteMatch) {
    const candidate = emoteMatch[1].trim().toLowerCase() as BotEmoteId;
    if (EMOTE_CYCLE.includes(candidate)) {
      emote = candidate;
    }
    cleanText = cleanText.replace(emoteMatch[0], '').trim();
  }

  return { cleanText, action, emote };
}
