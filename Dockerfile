FROM node:22-alpine

# Install pnpm
RUN npm install -g pnpm@9.12.0

WORKDIR /app

# Copy package files
COPY package.json pnpm-lock.yaml ./

# Install dependencies
RUN pnpm install --frozen-lockfile

# Copy source code
COPY . .

# Build the server
RUN pnpm run build

# Expose port
EXPOSE 3000

# Start the server
CMD ["pnpm", "run", "start"]
