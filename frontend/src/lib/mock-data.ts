export interface PricePoint {
  date: string;
  price: number;
}

export interface Product {
  id: string;
  name: string;
  category: string;
  price: number;
  trend: number;
  priceHistory: PricePoint[];
}

export const mockProducts: Product[] = [
  {
    id: '1',
    name: 'MacBook Pro 14"',
    category: 'Laptops',
    price: 1899,
    trend: -5,
    priceHistory: [
      { date: 'Jan', price: 2100 },
      { date: 'Feb', price: 2050 },
      { date: 'Mar', price: 1950 },
      { date: 'Apr', price: 1899 },
    ],
  },
  {
    id: '2',
    name: 'Sony WH-1000XM5',
    category: 'Headphones',
    price: 349,
    trend: 2,
    priceHistory: [
      { date: 'Jan', price: 320 },
      { date: 'Feb', price: 335 },
      { date: 'Mar', price: 342 },
      { date: 'Apr', price: 349 },
    ],
  },
  {
    id: '3',
    name: 'Dell XPS 13',
    category: 'Laptops',
    price: 1199,
    trend: -12,
    priceHistory: [
      { date: 'Jan', price: 1450 },
      { date: 'Feb', price: 1380 },
      { date: 'Mar', price: 1250 },
      { date: 'Apr', price: 1199 },
    ],
  },
];
