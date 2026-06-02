import Anthropic from '@anthropic-ai/sdk';
import { config } from '../config';
type AIAction =
  | 'rewrite' | 'grammar' | 'summarize' | 'translate'
  | 'tone-professional' | 'tone-casual' | 'expand' | 'shorten';

const client = new Anthropic({ apiKey: config.ai.anthropicApiKey });

const actionPrompts: Record<AIAction, string> = {
  rewrite: 'Rewrite the following text to be clearer and more professional while preserving its meaning. Return only the rewritten text.',
  grammar: 'Fix the grammar and spelling in the following text. Return only the corrected text without explanations.',
  summarize: 'Provide a concise summary of the following text. Return only the summary.',
  translate: 'Translate the following text. Return only the translation.',
  'tone-professional': 'Rewrite the following text in a professional, formal tone. Return only the rewritten text.',
  'tone-casual': 'Rewrite the following text in a friendly, casual tone. Return only the rewritten text.',
  expand: 'Expand the following text with more detail and context. Return only the expanded text.',
  shorten: 'Shorten the following text while keeping the key information. Return only the shortened text.',
};

export async function processAIAction(
  text: string,
  action: AIAction,
  language?: string
): Promise<string> {
  if (!config.ai.anthropicApiKey) {
    throw new Error('AI features require an Anthropic API key');
  }

  let systemPrompt = actionPrompts[action];
  if (action === 'translate' && language) {
    systemPrompt = `Translate the following text to ${language}. Return only the translation.`;
  }

  const message = await client.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 2048,
    system: systemPrompt,
    messages: [{ role: 'user', content: text }],
  });

  const content = message.content[0];
  if (content.type !== 'text') {
    throw new Error('Unexpected AI response type');
  }

  return content.text.trim();
}

export async function extractTextFromImage(imageBase64: string, mimeType: string): Promise<string> {
  if (!config.ai.anthropicApiKey) {
    throw new Error('OCR features require an Anthropic API key');
  }

  const message = await client.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 4096,
    messages: [
      {
        role: 'user',
        content: [
          {
            type: 'image',
            source: {
              type: 'base64',
              media_type: mimeType as 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp',
              data: imageBase64,
            },
          },
          {
            type: 'text',
            text: 'Extract all text from this image exactly as it appears, preserving formatting, line breaks, and structure. Return only the extracted text.',
          },
        ],
      },
    ],
  });

  const content = message.content[0];
  if (content.type !== 'text') {
    throw new Error('Unexpected AI response type');
  }

  return content.text;
}
