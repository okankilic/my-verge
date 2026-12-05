import { Capacitor, registerPlugin } from '@capacitor/core';
import { PLAN_TYPES, PlanType } from '../types';
import { isNative } from './platform';

// What Siri asked for. ios/App/App/SiriIntents.swift (App Intents) builds add, start and finish;
// SiriListsHandler.swift (SiriKit Lists, no Shortcuts app needed) builds save and finish. siri.md lists the phrases
export type VoiceCommand =
  | { action: 'add'; title: string; categoryId?: string; type?: PlanType }
  | { action: 'save'; title: string; categoryId?: string }
  | { action: 'start' | 'finish'; id: string };

// Local native plugin: ios/App/App/SiriInboxPlugin.swift (iOS only; there's no Android side).
// Commands wait natively until getPending takes them; voiceCommand only says that one has arrived.
export type SiriStatus = 'authorized' | 'denied' | 'restricted' | 'notDetermined';

interface SiriInboxPlugin {
  getPending(): Promise<{ items: Record<string, unknown>[] }>;
  plansChanged(): Promise<void>;
  siriStatus(): Promise<{ status: SiriStatus }>;
  requestSiri(): Promise<{ status: SiriStatus }>;
  addListener(event: 'voiceCommand', cb: () => void): Promise<{ remove: () => Promise<void> }>;
}

const SiriInbox = registerPlugin<SiriInboxPlugin>('SiriInbox');

export const isSiriAvailable = () => isNative && Capacitor.getPlatform() === 'ios';

const str = (value: unknown): string | undefined =>
  typeof value === 'string' && value.trim() ? value.trim() : undefined;

// Keep only well-formed commands; a missing or unknown type is dropped so the form starts on the verb's default kind
function toCommand(raw: Record<string, unknown>): VoiceCommand | null {
  const action = raw.action;
  if (action === 'add') {
    const type = PLAN_TYPES.find((p) => p === raw.type);
    return { action, title: str(raw.title) ?? '', categoryId: str(raw.categoryId), type };
  }
  if (action === 'save') {
    const title = str(raw.title);
    return title ? { action, title, categoryId: str(raw.categoryId) } : null;
  }
  if (action === 'start' || action === 'finish') {
    const id = str(raw.id);
    return id ? { action, id } : null;
  }
  return null;
}

// Call back for every command waiting now and for each one that arrives later. iOS only; returns a cleanup.
export function onVoiceCommand(cb: (command: VoiceCommand) => void): () => void {
  if (!isSiriAvailable()) return () => {};
  // getPending removes the commands natively, so always deliver what it returns, even after cleanup
  const drain = () =>
    SiriInbox.getPending()
      .then(({ items }) =>
        items.forEach((raw) => {
          const command = toCommand(raw);
          if (command) cb(command);
        })
      )
      .catch((err) => console.error('Could not read Siri commands:', err));

  const handle = SiriInbox.addListener('voiceCommand', drain);
  drain();
  return () => {
    handle.then((h) => h.remove()).catch(() => {});
  };
}

// Tells Siri the plan titles changed, so phrases that name a plan know the current ones
export function notifyPlansChanged(): void {
  if (!isSiriAvailable()) return;
  SiriInbox.plansChanged().catch(() => {});
}

// Whether SiriKit ("Add buy milk to Wishcrumbs") may run; null off iOS
export async function getSiriStatus(): Promise<SiriStatus | null> {
  if (!isSiriAvailable()) return null;
  try {
    return (await SiriInbox.siriStatus()).status;
  } catch {
    return null;
  }
}

// Shows iOS's Siri permission prompt (once; afterwards it only reports the answer)
export async function requestSiri(): Promise<SiriStatus | null> {
  if (!isSiriAvailable()) return null;
  try {
    return (await SiriInbox.requestSiri()).status;
  } catch {
    return null;
  }
}
