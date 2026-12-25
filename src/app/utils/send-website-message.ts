import { projectId, publicAnonKey } from './supabase/config';

export async function sendWebsiteMessage(payload: {
  name: string;
  email: string;
  message: string;
  kind?: 'preparation-feedback';
}) {
  const response = await fetch(
    `https://${projectId}.supabase.co/functions/v1/make-server-e4d9f7d7/send-message`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${publicAnonKey}`,
      },
      body: JSON.stringify(payload),
    },
  );
  if (!response.ok) throw new Error('Failed to send message');
}
