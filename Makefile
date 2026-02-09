# vihi-comms-service Makefile
# Node.js/TypeScript project with Makefile for compatibility with other services

.PHONY: install build start dev clean help tag tag-patch tag-minor tag-major

# Default target
all: help

install: ## Install dependencies
	@echo "Installing dependencies..."
	npm install

build: ## Build the TypeScript project
	@echo "Building..."
	npm run build

start: ## Start the service
	@echo "Starting service..."
	npm start

dev: ## Run in development mode with hot reload
	@echo "Starting in dev mode..."
	npm run dev

clean: ## Clean build artifacts
	@echo "Cleaning..."
	npm run clean
	rm -rf node_modules

# ==================== Docker ====================

docker-build: ## Build Docker image
	@echo "Building Docker image..."
	docker build -t vihi-comms-service:latest .

docker-run: ## Run Docker container
	@echo "Running Docker container..."
	docker run --rm --env-file .env vihi-comms-service:latest

# ==================== Version Control ====================

tag: tag-patch ## Tag and push a new version (defaults to patch)

tag-patch: ## Increment patch version (v1.0.0 -> v1.0.1)
	@LATEST=$$(git describe --tags --abbrev=0 2>/dev/null); \
	if [ -n "$$LATEST" ]; then \
		COMMITS=$$(git rev-list $$LATEST..HEAD --count 2>/dev/null || echo "0"); \
		if [ "$$COMMITS" -eq 0 ]; then \
			echo "No new commits since $$LATEST; skipping tag."; \
			exit 0; \
		fi; \
	fi; \
	LATEST=$${LATEST:-v0.0.0}; \
	MAJOR=$$(echo $$LATEST | sed 's/v//' | cut -d. -f1); \
	MINOR=$$(echo $$LATEST | sed 's/v//' | cut -d. -f2); \
	PATCH=$$(echo $$LATEST | sed 's/v//' | cut -d. -f3); \
	NEW_PATCH=$$((PATCH + 1)); \
	NEW_TAG="v$$MAJOR.$$MINOR.$$NEW_PATCH"; \
	echo "📦 Bumping $$LATEST → $$NEW_TAG"; \
	git tag -a $$NEW_TAG HEAD -m "Release $$NEW_TAG"; \
	git push origin $$NEW_TAG

tag-minor: ## Increment minor version (v1.0.3 -> v1.1.0)
	@LATEST=$$(git describe --tags --abbrev=0 2>/dev/null); \
	if [ -n "$$LATEST" ]; then \
		COMMITS=$$(git rev-list $$LATEST..HEAD --count 2>/dev/null || echo "0"); \
		if [ "$$COMMITS" -eq 0 ]; then \
			echo "No new commits since $$LATEST; skipping tag."; \
			exit 0; \
		fi; \
	fi; \
	LATEST=$${LATEST:-v0.0.0}; \
	MAJOR=$$(echo $$LATEST | sed 's/v//' | cut -d. -f1); \
	MINOR=$$(echo $$LATEST | sed 's/v//' | cut -d. -f2); \
	NEW_MINOR=$$((MINOR + 1)); \
	NEW_TAG="v$$MAJOR.$$NEW_MINOR.0"; \
	echo "📦 Bumping $$LATEST → $$NEW_TAG"; \
	git tag -a $$NEW_TAG HEAD -m "Release $$NEW_TAG"; \
	git push origin $$NEW_TAG

tag-major: ## Increment major version (v1.2.3 -> v2.0.0)
	@LATEST=$$(git describe --tags --abbrev=0 2>/dev/null); \
	if [ -n "$$LATEST" ]; then \
		COMMITS=$$(git rev-list $$LATEST..HEAD --count 2>/dev/null || echo "0"); \
		if [ "$$COMMITS" -eq 0 ]; then \
			echo "No new commits since $$LATEST; skipping tag."; \
			exit 0; \
		fi; \
	fi; \
	LATEST=$${LATEST:-v0.0.0}; \
	MAJOR=$$(echo $$LATEST | sed 's/v//' | cut -d. -f1); \
	NEW_MAJOR=$$((MAJOR + 1)); \
	NEW_TAG="v$$NEW_MAJOR.0.0"; \
	echo "📦 Bumping $$LATEST → $$NEW_TAG"; \
	git tag -a $$NEW_TAG HEAD -m "Release $$NEW_TAG"; \
	git push origin $$NEW_TAG

# ==================== Help ====================

help: ## Show this help message
	@echo "Usage: make [target]"
	@echo ""
	@echo "Available targets:"
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-15s\033[0m %s\n", $$1, $$2}'
