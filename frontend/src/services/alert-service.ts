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

/** Rejects when the server did not record the alert. */
export async function createPriceAlert(
  payload: CreateAlertPayload,
): Promise<CreateAlertResponse> {
  const response = await fetch(`${API_BASE_URL}/alerts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`Alert request failed (${response.status})`);
  }

  return (await response.json()) as CreateAlertResponse;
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
