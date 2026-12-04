# Production image for the hosted demo on DigitalOcean App Platform (.do/app.yaml).
# The web service runs `next start`; the pre-deploy job reuses this image to migrate and seed,
# which is why the dev dependencies (tsx) stay installed.
FROM node:22-bookworm-slim
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build
ENV PORT=8080
EXPOSE 8080
CMD ["node_modules/.bin/next", "start"]
