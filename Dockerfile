FROM node:24-alpine
WORKDIR /app
COPY package.json ./
COPY src ./src
COPY public ./public
COPY db ./db
COPY docs ./docs
COPY README.md ./
ENV PORT=3000 DATA_FILE=/app/data/store.json
VOLUME ["/app/data"]
EXPOSE 3000
CMD ["node", "src/server.ts"]
