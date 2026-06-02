# Production Deployment Guide

## Prerequisites

- Docker ≥ 24 and Docker Compose v2
- A server with at least 2 vCPU / 4 GB RAM
- A domain name with DNS pointing to your server
- An Anthropic API key (for AI features)

---

## 1. Server setup

```bash
# Ubuntu 22.04
sudo apt update && sudo apt upgrade -y
sudo apt install -y docker.io docker-compose-v2 git

# Add current user to docker group
sudo usermod -aG docker $USER && newgrp docker
```

---

## 2. Clone the repository

```bash
git clone https://github.com/your-org/pdf-editor.git /opt/pdf-editor
cd /opt/pdf-editor
```

---

## 3. Configure environment

```bash
cp .env.example .env
# Edit with your actual values
nano .env
```

Required variables:

| Variable | Example |
|---|---|
| `POSTGRES_PASSWORD` | `s3cur3-db-pass` |
| `REDIS_PASSWORD` | `s3cur3-redis-pass` |
| `JWT_SECRET` | 64-char random string |
| `ANTHROPIC_API_KEY` | `sk-ant-…` |
| `NEXT_PUBLIC_API_URL` | `https://api.yourdomain.com` |
| `NEXT_PUBLIC_WS_URL` | `wss://api.yourdomain.com` |
| `CORS_ORIGINS` | `https://yourdomain.com` |

Generate a strong JWT secret:
```bash
openssl rand -hex 32
```

---

## 4. SSL certificates

```bash
mkdir -p docker/nginx/ssl

# Option A: Let's Encrypt (recommended)
sudo apt install -y certbot
sudo certbot certonly --standalone -d yourdomain.com -d api.yourdomain.com
sudo cp /etc/letsencrypt/live/yourdomain.com/fullchain.pem docker/nginx/ssl/cert.pem
sudo cp /etc/letsencrypt/live/yourdomain.com/privkey.pem docker/nginx/ssl/key.pem

# Option B: Self-signed (development only)
openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
  -keyout docker/nginx/ssl/key.pem \
  -out docker/nginx/ssl/cert.pem \
  -subj "/CN=localhost"
```

---

## 5. Deploy

```bash
docker-compose -f docker-compose.prod.yml pull
docker-compose -f docker-compose.prod.yml up -d

# Run database migrations and seed
docker-compose -f docker-compose.prod.yml exec api npx prisma migrate deploy
docker-compose -f docker-compose.prod.yml exec api npm run db:seed
```

---

## 6. Verify

```bash
# Health check
curl https://api.yourdomain.com/health

# View logs
docker-compose -f docker-compose.prod.yml logs -f api
docker-compose -f docker-compose.prod.yml logs -f web
```

---

## 7. Updates

```bash
cd /opt/pdf-editor
git pull origin main
docker-compose -f docker-compose.prod.yml build
docker-compose -f docker-compose.prod.yml up -d --no-deps api web
docker system prune -f
```

---

## 8. Database backups

```bash
# Manual backup
docker-compose -f docker-compose.prod.yml exec postgres \
  pg_dump -U postgres pdf_editor > backup_$(date +%Y%m%d).sql

# Automated nightly backup (add to crontab)
# 0 2 * * * /opt/pdf-editor/scripts/backup.sh
```

---

## 9. Monitoring

The app exposes:
- `GET /health` — API liveness check
- Prometheus metrics can be added via `express-prometheus-middleware`

Recommended stack: **Grafana + Loki** for log aggregation, or use a hosted service like Datadog or New Relic.

---

## 10. Scaling

For horizontal scaling:
- Move uploads to **AWS S3** (`STORAGE_TYPE=s3` in `.env`)
- Use **Redis Cluster** or **Elasticache** for session state
- Add a **load balancer** in front of multiple API replicas
- Use **sticky sessions** or Redis adapter for Socket.io

```bash
# Scale API to 3 replicas
docker-compose -f docker-compose.prod.yml up -d --scale api=3
```
