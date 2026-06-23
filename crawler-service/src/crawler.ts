import { chromium } from 'playwright';

export interface ScrapeResult {
  price: number;
  currency: string;
  name: string;
}

export class WebCrawler {
  async scrapeProduct(url: string): Promise<ScrapeResult> {
    const browser = await chromium.launch({ headless: true });
    const page = await browser.newPage();
    
    try {
      await page.goto(url, { waitUntil: 'domcontentloaded' });

      // Improved selector logic (placeholder example)
      const priceElement = await page.waitForSelector('.product-price', { timeout: 5000 });
      const priceText = await priceElement.innerText();
      
      const name = await page.title();

      return {
        price: parseFloat(priceText.replace(/[^0-9.]/g, '')),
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
}
