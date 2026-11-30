# Builds the app and serves the production build on port 3000. No keys or accounts are needed.
#   docker build -t hire .
#   docker run -p 3000:3000 hire
# Records are kept in /app/data inside the container. Add  -v hire-data:/app/data  to keep them between runs.
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0 HIRE_DATA=/app/data/hire.json
COPY --from=build /app/package.json /app/package-lock.json ./
RUN npm ci --omit=dev && mkdir -p /app/data && chown -R node:node /app/data
COPY --from=build /app/.next ./.next
COPY --from=build /app/public ./public
COPY --from=build /app/next.config.mjs ./
USER node
EXPOSE 3000
CMD ["npm", "start"]
