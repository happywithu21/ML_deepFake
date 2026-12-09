import { IS_SUPABASE_CONFIGURED, SUPABASE_ANON_KEY, SUPABASE_URL, supabase } from '../lib/supabaseClient';
import {
  BotEmoteId,
  EMOTE_CYCLE,
  GuideAction,
  GuideAttachment,
  GuideHistoryTurn,
  GuideReply,
  parseStructuredTags,
  stripIncompleteOrFullTags
} from '../utils/guideTags';

export type { BotEmoteId, GuideAction, GuideAttachment, GuideHistoryTurn, GuideReply };
export { EMOTE_CYCLE, parseStructuredTags, stripIncompleteOrFullTags };

function minimalOfflineFallback(prompt: string, hasImage?: boolean): GuideReply {
  const q = prompt.toLowerCase();
  if (hasImage || /\b(photo|image|video|voice|audio|fake|scanner|upload|media)\b/.test(q)) {
    return {
      text: 'Open our Media Scanner to inspect any photo, video, or voice clip for AI generation markers and forensic telemetry.',
      action: { target: '/dashboard/media', label: 'Open Media Scanner' },
      emote: 'excited'
    };
  }
  if (/\b(scam|phish|link|sms|email|text|fraud|message)\b/.test(q)) {
    return {
      text: 'Paste any suspicious text, link, or email into our Scam Checker to spot coercion tactics and lookalike domains right away.',
      action: { target: '/dashboard/scam', label: 'Open Scam Checker' },
      emote: 'think'
    };
  }
  if (/\b(dashboard|portal|charts|history|reports|settings)\b/.test(q)) {
    return {
      text: 'Opening your Dashboard workspace where you can scan media, inspect messages, and view forensic reports.',
      action: { target: '/dashboard', label: 'Open Dashboard' },
      emote: 'excited'
    };
  }
  return {
    text: 'Deceptra AI checks photos, videos, voices, and suspicious messages in plain words so you know what is real vs. AI fake. Where would you like to go?',
    action: { target: '#capabilities', label: 'Explore Features' },
    emote: 'happy'
  };
}

export async function askOrangeBotGuide(
  userMessage: string,
  history: GuideHistoryTurn[],
  onPartialText?: (partial: string) => void,
  attachment?: GuideAttachment
): Promise<GuideReply> {
  if (!IS_SUPABASE_CONFIGURED || !SUPABASE_URL) {
    return minimalOfflineFallback(userMessage, Boolean(attachment));
  }

  try {
    let bearer = SUPABASE_ANON_KEY;
    if (supabase) {
      const { data } = await supabase.auth.getSession();
      if (data.session?.access_token) {
        bearer = data.session.access_token;
      }
    }

    const res = await fetch(`${SUPABASE_URL}/functions/v1/orangebot-guide`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${bearer}`
      },
      body: JSON.stringify({
        message: userMessage,
        history: history.slice(-8),
        ...(attachment
          ? { imageBase64: attachment.base64, imageMimeType: attachment.mimeType }
          : {})
      })
    });

    if (!res.ok || !res.body) {
      return minimalOfflineFallback(userMessage, Boolean(attachment));
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let sseBuffer = '';
    let fullRaw = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      sseBuffer += decoder.decode(value, { stream: true });
      const lines = sseBuffer.split(/\r?\n/);
      sseBuffer = lines.pop() || '';

      for (const line of lines) {
        if (!line.startsWith('data:')) continue;
        const jsonStr = line.slice(5).trim();
        if (!jsonStr || jsonStr === '[DONE]') continue;

        try {
          const parsedChunk = JSON.parse(jsonStr);
          const tokenText = parsedChunk?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (typeof tokenText === 'string' && tokenText) {
            fullRaw += tokenText;
            const visible = stripIncompleteOrFullTags(fullRaw);
            if (visible && onPartialText) {
              onPartialText(visible);
            }
          }
        } catch {
          // Wait for remaining SSE fragments cleanly
        }
      }
    }

    const parsed = parseStructuredTags(fullRaw);
    if (!parsed.cleanText) {
      return minimalOfflineFallback(userMessage, Boolean(attachment));
    }

    return {
      text: parsed.cleanText,
      action: parsed.action,
      emote: parsed.emote || 'happy'
    };
  } catch {
    return minimalOfflineFallback(userMessage, Boolean(attachment));
  }
}
