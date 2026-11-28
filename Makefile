# CreepGuard UI — Makefile
#
#   make dev                              Vite dev server, /api → API_PROXY_TARGET
#   make mock                             Vite dev server with the in-process API stub
#   make check                            typecheck + lint + test
#   make deploy ENV=dev DIST_ID=E1ABC…    build and deploy to S3 + CloudFront

ENV     ?= dev
BUCKET  ?= creep-guard-web-$(ENV)
DIST_ID ?=

.PHONY: help install dev mock typecheck lint test check build preview deploy clean

help: ## Show this help
	@awk 'BEGIN {FS = ":.*?## "} /^[a-zA-Z_-]+:.*?## / {printf "  %-10s %s\n", $$1, $$2}' $(MAKEFILE_LIST)

install: ## npm ci
	npm ci

dev: ## Dev server (proxy /api to the backend)
	npm run dev

mock: ## Dev server with mock API (no backend needed)
	npm run dev:mock

typecheck: ## vue-tsc
	npm run typecheck

lint: ## ESLint + Prettier check
	npm run lint

test: ## Vitest
	npm run test

check: typecheck lint test ## All quality checks

build: ## Production build → dist/
	npm run build

preview: build ## Serve dist/ locally
	npm run preview

deploy: ## Build and deploy: make deploy ENV=prod DIST_ID=E1ABC...  (bucket/distribution from creep-guard-be terraform outputs)
	@test -n "$(DIST_ID)" || (echo "DIST_ID is required (terraform output -raw distribution_id)" && exit 1)
	npm ci && npm run build
	aws s3 sync dist/ s3://$(BUCKET)/ --delete --exclude index.html --cache-control "public,max-age=31536000,immutable"
	aws s3 cp dist/index.html s3://$(BUCKET)/index.html --cache-control "no-cache" --content-type "text/html; charset=utf-8"
	aws cloudfront create-invalidation --distribution-id $(DIST_ID) --paths "/index.html"

clean: ## Remove build output
	rm -rf dist coverage
