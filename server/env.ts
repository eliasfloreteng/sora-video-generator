const APP_PASSWORD = process.env.APP_PASSWORD;
const SERVER_OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const NODE_ENV = process.env.NODE_ENV ?? "development";

if (!SERVER_OPENAI_API_KEY) {
  console.warn(
    "[videogen] OPENAI_API_KEY is not set. Password-authenticated users will not be able to create videos until a server key is provided.",
  );
}

if (!APP_PASSWORD) {
  console.warn(
    "[videogen] APP_PASSWORD is not set. Only personal API keys can be used unless a password is configured.",
  );
}

export const env = {
  appPassword: APP_PASSWORD,
  serverApiKey: SERVER_OPENAI_API_KEY,
  nodeEnv: NODE_ENV,
  port: Number.parseInt(process.env.PORT ?? "3000", 10),
};

export const isProduction = env.nodeEnv === "production";
