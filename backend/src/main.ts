import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import dotenv from 'dotenv';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';
import {
  Environment,
  validateEnvironment,
} from './common/config/env.validation';

// Load and strictly validate environment variables before booting
dotenv.config();
const env = validateEnvironment(process.env);

async function bootstrap() {
  // The default parsers also accept HTML forms: configureApp registers JSON only
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: false,
  });
  configureApp(app, env);
  app.enableShutdownHooks();

  // Development is reachable from this machine only
  const host =
    env.HOST ??
    (env.NODE_ENV === Environment.Production ? '0.0.0.0' : '127.0.0.1');

  await app.listen(env.PORT, host);
  console.log(`DealPulse API listening on http://${host}:${env.PORT}`);
}
void bootstrap();
