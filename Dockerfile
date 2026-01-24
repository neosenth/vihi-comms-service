# Build stage
FROM cr.xsenth.com/library/node:22-alpine3.23 AS builder

# Set working directory
WORKDIR /app

# Copy package files
COPY package.json package-lock.json ./

# Install all dependencies (including devDependencies for build)
RUN npm ci

# Copy source code
COPY . .

# Build TypeScript
RUN npm run build

# Production stage
FROM cr.xsenth.com/library/node:22-alpine3.23

# Install dumb-init for proper signal handling
RUN apk add --no-cache dumb-init

# Create non-root user
RUN addgroup -g 1001 -S vihi && \
    adduser -u 1001 -S vihi -G vihi

# Set working directory
WORKDIR /app

# Copy package files
COPY package.json package-lock.json ./

# Install only production dependencies
RUN npm ci --only=production && npm cache clean --force

# Copy built files from builder
COPY --from=builder /app/dist ./dist

# Copy email templates
COPY --from=builder /app/src/templates ./src/templates

# Change ownership to non-root user
RUN chown -R vihi:vihi /app

# Switch to non-root user
USER vihi

# Use dumb-init to handle signals properly
ENTRYPOINT ["dumb-init", "--"]

# Run the application
CMD ["node", "dist/index.js"]

