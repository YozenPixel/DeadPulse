export interface PriceData {
  productId: string;
  price: number;
  date: Date;
}

export interface PredictionResult {
  productId: string;
  predictedPrice: number;
  confidence: number;
  recommendedAction: 'buy' | 'wait';
}

export class AnalyticsEngine {
  async predictPriceDrop(history: PriceData[]): Promise<PredictionResult> {
    if (history.length < 2) {
      return {
        productId: history[0]?.productId || 'unknown',
        predictedPrice: history[0]?.price || 0,
        confidence: 0,
        recommendedAction: 'wait',
      };
    }

    // Basic heuristic: check if recent prices are trending downward
    const recentPrices = history.slice(-3).map(p => p.price);
    const isTrendingDown = recentPrices[recentPrices.length - 1] < recentPrices[0];
    
    return {
      productId: history[0].productId,
      predictedPrice: recentPrices[recentPrices.length - 1] * 0.95, // 5% predicted drop
      confidence: isTrendingDown ? 0.75 : 0.2,
      recommendedAction: isTrendingDown ? 'wait' : 'buy',
    };
  }
}
