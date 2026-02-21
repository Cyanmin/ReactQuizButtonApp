# Infra (CDK)

This folder contains an AWS CDK v2 app to deploy the demo stack:

- ECS Fargate service that builds the container image from `apps/api`.
- S3 bucket + CloudFront distribution deployed from `apps/web/dist`.

Quick start:

1. Install infra deps:
```
cd infra
npm install
```
2. Build web and api artifacts locally (CDK will upload them):
```
npm --workspace=apps/web run build
npm --workspace=apps/api run build
```
3. Bootstrap and deploy (ensure AWS credentials are configured):
```
cd infra
npm run bootstrap
npm run deploy
```

Notes:
- CDK will build the Docker image from `apps/api` and push to ECR during deploy.
- Ensure `apps/web/dist` contains the Vite build output before deploy.
