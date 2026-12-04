FROM node:22-alpine AS frontend
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY index.html vite.config.js ./
COPY src ./src
COPY public ./public
RUN npm run build

FROM eclipse-temurin:21-jdk AS java-build
WORKDIR /app
COPY backend/src ./src
RUN mkdir out && find src -name '*.java' > sources.txt && javac -encoding UTF-8 -d out @sources.txt

FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=frontend /app/dist ./dist
COPY --from=java-build /app/out ./out
ENV PORT=8080 HOST=0.0.0.0 DATA_DIR=/app/data STATIC_DIR=/app/dist
RUN mkdir -p /app/data
VOLUME ["/app/data"]
EXPOSE 8080
CMD ["java", "-cp", "/app/out", "savethewatt.Main"]
