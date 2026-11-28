import { chromium } from 'playwright';
import { parsePrice } from './parse-price';
import { assertPublicUrl } from './url-guard';

export interface ScrapeResult {
  sku: string;
  price: number;
  currency: string;
  name: string;
}

export class WebCrawler {
  async scrapeProduct(url: string, sku?: string): Promise<ScrapeResult> {
    await assertPublicUrl(url);
    const browser = await chromium.launch({ headless: true });
    const page = await browser.newPage();

    try {
      await page.goto(url, { waitUntil: 'domcontentloaded' });
      // A redirect must not lead to the internal network either
      await assertPublicUrl(page.url());

      // Selector fallback strategy
      const priceElement = await page.waitForSelector('.product-price, [data-price], .price', {
        timeout: 5000,
      });
      const priceText = await priceElement.innerText();
      const name = (await page.title()) || 'Unknown Product';
      const cleanSku = sku || url.split('/').filter(Boolean).pop() || 'item-unknown';

      return {
        sku: cleanSku,
        price: parsePrice(priceText),
        currency: 'EUR',
        name,
      };
    } catch (error) {
      console.error(`Error scraping ${url}:`, error);
      throw error;
    } finally {
      await browser.close();
    }
  }

  async scrapeAndIngest(
    url: string,
    sku: string,
    apiUrl: string = process.env.API_URL ?? 'http://localhost:4000',
  ) {
    const result = await this.scrapeProduct(url, sku);
    const response = await fetch(`${apiUrl}/products/ingest`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(process.env.ADMIN_API_KEY
          ? { 'x-api-key': process.env.ADMIN_API_KEY }
          : {}),
      },
      body: JSON.stringify([
        {
          sku: result.sku,
          name: result.name,
          price: result.price,
        },
      ]),
    });

    if (!response.ok) {
      throw new Error(`Failed to ingest product price (${response.status})`);
    }

    return response.json();
  }
}
