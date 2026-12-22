up:
	docker compose up -d --build

down:
	docker compose down

logs:
	docker compose logs -f backend

test:
	cd backend && npm test

reindex:
	docker compose exec backend npm run reindex
seed:
	docker compose exec backend npm run seed