# Life Plus Medical: Operations

The Operations interface of the Life Plus Medical Equipments operations platform. What it does and the screen list: [PLAN.md](PLAN.md). Project status: [backend docs/STATUS.md](https://github.com/Testorgsart/lifeplusmedical-platform-backend/blob/main/docs/STATUS.md).

## Run locally

1. Clone this repo **next to** [lifeplusmedical-platform-backend](https://github.com/Testorgsart/lifeplusmedical-platform-backend) and start the backend (see its README).
2. Then:
```
pnpm install
pnpm dev        # http://localhost:5174
```
Log in with a user created by the backend's `pnpm db:seed` (or in the admin interface).

`/api` is proxied to `http://localhost:3000` in dev. In production nginx does the same, so the code always calls relative `/api/...` paths.

## Build & deploy
```
pnpm build      # outputs dist/, served as static files by nginx
```
