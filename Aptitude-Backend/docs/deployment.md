# KnowU deployment settings

## Render backend

Configure the backend service with:

- Root directory: `Aptitude-Backend`
- Build command: `npm install`
- Start command: `npm start`
- `NODE_ENV=production`
- `MONGO_URI`: the Atlas connection string, with Atlas network access configured
- `JWT_SECRET`: a private random value with at least 32 characters
- `CLIENT_ORIGIN`: the exact deployed frontend origin

The backend connects to the `aptitude_platform` database. Production startup fails when
`MONGO_URI` is missing or points at localhost. Do not add Atlas credentials to this file.

## Frontend static site

Configure the static site with:

- Root directory: `Aptitude-Frontend`
- Build command: `npm install && npm run build`
- Publish directory: `dist`
- `VITE_API_BASE_URL`: `https://<your-render-backend>.onrender.com/api`

Vite's `/api` proxy only runs on the development server. The deployed static site needs the
backend URL above, followed by a new frontend build after changing the environment variable.
The exact Render service hostname must come from the service dashboard; it is not present in
this checkout. The frontend fails with a configuration message instead of silently sending
production authentication requests to its own static-site origin.

The API mounts authentication at `/api/auth`, including registration, login, and current-user
lookup. No email delivery is claimed: password reset and verification endpoints remain
unavailable until SMTP or a transactional email provider is configured.
