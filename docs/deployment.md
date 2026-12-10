# IntelliCost Deployment Guide

## 1. Local Docker Compose Deployment
```bash
cp .env.example .env
docker compose up --build
```
- PostgreSQL runs on `localhost:5432`
- FastAPI Backend runs on `http://localhost:8000` (`/docs` for Swagger)
- Next.js Frontend runs on `http://localhost:3000`

## 2. Database Migrations (Alembic)
```bash
cd backend
alembic upgrade head
```

## 3. AWS Production Deployment (Terraform + ECS Fargate)
1. Provision VPC, public subnets, S3 CUR bucket, ECS Fargate cluster, and IAM task roles:
   ```bash
   cd infrastructure/terraform
   terraform init
   terraform plan
   terraform apply
   ```
2. Build and push container images to Amazon ECR.
3. Store `JWT_SECRET` and `DATABASE_URL` (Amazon RDS PostgreSQL) in AWS Secrets Manager.
4. Deploy backend ECS service using `ecs_task_role` (prefer IAM task roles over static IAM access keys).
5. Keep `DEFAULT_DRY_RUN=True` and enforce least-privilege read-only IAM policies by default; enable remediation permissions only on explicitly scoped target accounts.
