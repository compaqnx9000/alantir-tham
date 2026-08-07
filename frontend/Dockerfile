FROM node:20-slim AS build

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .

# Vite embeds these at build time (same as local frontend/.env).
ARG VITE_CESIUM_ION_TOKEN=
ARG VITE_OPENSKY_CLIENT_ID=
ARG VITE_OPENSKY_CLIENT_SECRET=
ENV VITE_CESIUM_ION_TOKEN=$VITE_CESIUM_ION_TOKEN \
    VITE_OPENSKY_CLIENT_ID=$VITE_OPENSKY_CLIENT_ID \
    VITE_OPENSKY_CLIENT_SECRET=$VITE_OPENSKY_CLIENT_SECRET

RUN test -f node_modules/cesium/Build/Cesium/Cesium.js
RUN npm run build
RUN test -d dist/cesium

FROM nginx:alpine

COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
