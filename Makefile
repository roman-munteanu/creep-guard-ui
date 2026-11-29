# CreepGuard UI — Makefile
#
#   make dev                              Vite dev server, /api → API_PROXY_TARGET
#   make mock                             Vite dev server with the in-process API stub
#   make check                            typecheck + lint + test
#   make deploy                           build and deploy to S3 + CloudFront
#
# Deploy uses the AWS CLI named profile AWS_PROFILE_NAME (default: roman). The web bucket and the
# CloudFront distribution ID are read from the creep-guard-be Terraform outputs (single env: prod);
# override with `make deploy BUCKET=… DIST_ID=…` if needed.

BE_TF_DIR        ?= ../creep-guard-be/terraform
AWS_PROFILE_NAME ?= roman
AWS              := aws --profile $(AWS_PROFILE_NAME)

ifeq ($(origin BUCKET), undefined)
BUCKET := $(shell terraform -chdir=$(BE_TF_DIR) output -raw web_bucket 2>/dev/null)
endif
ifeq ($(origin DIST_ID), undefined)
DIST_ID := $(shell terraform -chdir=$(BE_TF_DIR) output -raw distribution_id 2>/dev/null)
endif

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

deploy: ## Build and deploy to S3 + CloudFront (bucket/distribution from creep-guard-be terraform outputs)
	@test -n "$(BUCKET)" -a -n "$(DIST_ID)" || (echo "web_bucket / distribution_id not found in $(BE_TF_DIR) outputs: apply creep-guard-be Step 2 first, or pass BUCKET=… DIST_ID=…" && exit 1)
	@echo "→ deploying to s3://$(BUCKET) (CloudFront $(DIST_ID))"
	npm ci && npm run build
	$(AWS) s3 sync dist/ s3://$(BUCKET)/ --delete --exclude index.html --cache-control "public,max-age=31536000,immutable"
	$(AWS) s3 cp dist/index.html s3://$(BUCKET)/index.html --cache-control "no-cache" --content-type "text/html; charset=utf-8"
	$(AWS) cloudfront create-invalidation --distribution-id $(DIST_ID) --paths "/index.html"

clean: ## Remove build output
	rm -rf dist coverage
