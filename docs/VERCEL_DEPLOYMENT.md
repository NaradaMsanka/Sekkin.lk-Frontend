# Vercel deployment

Use the frontend repository root, which is `Frontend/frontend` in this local workspace.

| Setting | Value |
| --- | --- |
| Framework | Vite |
| Git repository | `NaradaMsanka/Sekkin.lk-Frontend` |
| Production branch | `main` |
| Root directory | `./` (repository root) |
| Install command | `npm ci` |
| Build command | `npm run build` |
| Output directory | `dist` |
| Node.js | `22.x` |

## API configuration

The committed `.env.example` documents the only frontend variable. Create a local `.env` from it and set `VITE_API_BASE_URL` to the API origin you intend to use (for example, `http://localhost:8080` with a local backend). The local `.env` is ignored by Git. Restart Vite after changing it.

In the Vercel project, open **Settings → Environment Variables** and set `VITE_API_BASE_URL=https://api.sekkin.lk` for Production. Set it for Preview as well if preview builds should use that API. Create a new deployment after changing a Vercel variable; existing deployments keep their old build-time value. The frontend defaults to `https://api.sekkin.lk` if the variable is absent.

`VITE_*` values are included in browser JavaScript. This API origin is public, but passwords, database credentials, JWT secrets, Cloudinary secrets, and payment provider secrets must stay in the backend hosting environment. Never put them in a frontend env file or a Vercel `VITE_*` variable.

The deployed backend must allow the exact frontend origins in `CORS_ALLOWED_ORIGINS` (for example, `https://www.sekkin.lk,https://sekkin.lk,https://sekkin-lk-frontend.vercel.app` if all three are used). Configure that value on the backend host; a local backend `.env` does not configure the deployed process. The `vercel.json` `/api` rewrite also targets `https://api.sekkin.lk`, so keep that destination aligned if the API origin changes.

The app builds directly with Vite. `vercel.json` includes the SPA rewrite so routes such as `/admin`, `/login`, and `/cart` load directly.

To check locally, run `npm run build`, then `npm run preview`.

`npm run build:vercel` remains a compatibility alias for the same normal build. Production builds do not invoke the optional merchant-content checker.

Create a deployment from the latest verified Git revision. Clicking Redeploy on the old failed `2001fe8` deployment rebuilds that old source, including its old blocking build script.

The local demo uses `npm run dev:demo` with the backend's temporary demo profile. This does not verify a hosted deployment. Record the deployed source revision and repeat frontend/API checks before claiming the hosted store is operational.
