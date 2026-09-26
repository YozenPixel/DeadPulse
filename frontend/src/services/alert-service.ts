import type { Product } from '@/lib/mock-data';
import { API_BASE_URL } from '@/lib/api-config';

export interface CreateAlertPayload {
  email: string;
  productId: string;
  productName: string;
  targetPrice?: number;
}

export interface CreateAlertResponse {
  ok: boolean;
  message: string;
  alert?: {
    id: number;
    email: string;
    productId: string;
    productName: string;
    targetPrice?: number;
    createdAt: string;
  };
}

const ALERTS_STORAGE_KEY = 'dealpulse-alerts';

export async function createPriceAlert(
  payload: CreateAlertPayload,
): Promise<CreateAlertResponse> {
  try {
    const response = await fetch(`${API_BASE_URL}/alerts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (response.ok) {
      const result = (await response.json()) as CreateAlertResponse;
      persistAlertLocally(payload);
      return result;
    }

    throw new Error(`Alert request failed (${response.status})`);
  } catch (error) {
    persistAlertLocally(payload);
    return {
      ok: true,
      message:
        error instanceof Error && error.message.includes('fetch')
          ? 'Price alert saved locally. Connect the backend to sync alerts across devices.'
          : 'Price alert saved locally while the server is unavailable.',
    };
  }
}

function persistAlertLocally(payload: CreateAlertPayload) {
  if (typeof window === 'undefined') return;

  const existing = JSON.parse(
    localStorage.getItem(ALERTS_STORAGE_KEY) ?? '[]',
  ) as CreateAlertPayload[];

  existing.push(payload);
  localStorage.setItem(ALERTS_STORAGE_KEY, JSON.stringify(existing));
}

export async function fetchAlertHistory(email?: string) {
  try {
    const url = email
      ? `${API_BASE_URL}/alerts/history?email=${encodeURIComponent(email)}`
      : `${API_BASE_URL}/alerts/history`;
    const res = await fetch(url);
    if (!res.ok) return [];
    return (await res.json()) as Array<{
      id: number;
      email: string;
      subject: string;
      message: string;
      status: string;
      sentAt: string;
    }>;
  } catch {
    return [];
  }
}

export type AlertProduct = Pick<Product, 'id' | 'name' | 'price'>;
