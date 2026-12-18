FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY . .
ARG VITE_API_BASE_URL=/api/v1
ARG VITE_MAIN_SITE_URL
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL VITE_MAIN_SITE_URL=$VITE_MAIN_SITE_URL
RUN npm run build

FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
