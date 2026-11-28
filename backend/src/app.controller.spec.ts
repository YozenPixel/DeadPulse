import { AppController } from './app.controller';

describe('AppController', () => {
  it('should return "Hello World!"', () => {
    expect(new AppController().getHello()).toBe('Hello World!');
  });
});
