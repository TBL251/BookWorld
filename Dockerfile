FROM node:26-alpine AS builder
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
# Public values that Vite writes into the site. Without them it runs on browser storage and demo accounts.
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_PUBLISHABLE_KEY
RUN npm run build

# Sends the emails about orders; built with --target mailer.
FROM node:26-alpine AS mailer
WORKDIR /app
COPY --from=builder /app/node_modules/nodemailer ./node_modules/nodemailer
COPY mailer ./
USER node
CMD ["node", "index.mjs"]

# Gives out recordings and covers; built with --target media.
FROM node:26-alpine AS media
WORKDIR /app
COPY --from=builder /app/node_modules/sharp ./node_modules/sharp
COPY --from=builder /app/node_modules/@img ./node_modules/@img
COPY --from=builder /app/node_modules/detect-libc ./node_modules/detect-libc
COPY media ./
USER node
CMD ["node", "index.mjs"]

FROM nginx:stable-alpine
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY docker/security-headers.conf /etc/nginx/security-headers.conf
ARG VITE_SUPABASE_URL
RUN sed -i "s| SUPABASE_URL;| $VITE_SUPABASE_URL;|" /etc/nginx/security-headers.conf
COPY --from=builder /app/dist /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --start-interval=1s --retries=3 \
  CMD wget -qO- http://127.0.0.1/healthz > /dev/null || exit 1
