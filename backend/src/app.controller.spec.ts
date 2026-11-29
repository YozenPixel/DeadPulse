import { AppController } from './app.controller';

describe('AppController', () => {
  it('answers "pong" to the health check', () => {
    expect(new AppController().ping()).toBe('pong');
  });
});
