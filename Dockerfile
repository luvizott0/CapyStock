# Stage 1: Build da aplicação Vue 3 / Vite
FROM public.ecr.aws/docker/library/node:22-alpine AS builder

WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm install --legacy-peer-deps

COPY . .

ARG VITE_API_URL=/api
ENV VITE_API_URL=$VITE_API_URL

RUN npm run build

# Stage 2: Servidor Nginx ultra-leve
FROM public.ecr.aws/docker/library/nginx:alpine

RUN apk add --no-cache curl

COPY docker/nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=builder /app/dist /usr/share/nginx/html

ENV BACKEND_HOST=capihouse-api
ENV BACKEND_PORT=8000
ENV PORT=80

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
