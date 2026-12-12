import { api } from '../api/client';
import { errMsg } from './format';

const SUBJECTS = ['lead', 'rental', 'sale', 'sleep_study'] as const;

// Prepare a templated WhatsApp message and open it in a new tab. Returns an error message, or null.
export async function openWhatsApp(template: string, subjectType: string, subjectId: string) {
  if (!(SUBJECTS as readonly string[]).includes(subjectType)) return 'This task cannot prepare a message.';
  const w = window.open('', '_blank'); // opened synchronously so mobile browsers do not block it
  const { data, error } = await api.POST('/api/messages/prepare', { body: { template, subjectType: subjectType as (typeof SUBJECTS)[number], subjectId } });
  if (!data) {
    w?.close();
    return errMsg(error);
  }
  if (w) w.location.href = data.url;
  else window.location.href = data.url;
  return null;
}
