# Nexus Ireland — Backend

Express API for the Nexus Ireland property site. It stores listings and viewing inquiries in MongoDB, handles admin login, and uploads property images to Cloudinary.

## Overview

The public site needs a list of properties, a single-property payload, and a way to submit a viewing request. The admin UI needs login, CRUD on listings, and a list of inquiries. This service is that API.

## Problem

A static frontend cannot persist listings, restrict writes to staff, or accept contact forms without a server. This API is the source of truth for those operations.

## Responsibilities

- Serve property listings (filterable by type and price)
- Accept public viewing inquiries
- Authenticate admin and demo users with JWT
- Restrict demo users to read-only mutations
- Upload and delete listing images on Cloudinary
- Validate request bodies with Joi

## Tech stack

- Node.js, Express 5
- MongoDB (Mongoose)
- JWT (`jsonwebtoken`) and bcrypt (`bcryptjs`)
- Joi, Helmet, CORS, `express-rate-limit`
- Multer + Cloudinary (`multer-storage-cloudinary`)
- `dotenv`

## Architecture

`server.js` loads env, validates `MONGODB_URI` and `JWT_SECRET`, applies Helmet and CORS, then mounts route modules under `/api`. Controllers talk to Mongoose models. Property create/update goes through Multer (Cloudinary storage) then Joi. Auth middleware attaches the JWT payload; `checkReadOnly` blocks non-GET requests when `role` is `demo`.

```
Client
  -> /api/auth, /api/properties, /api/inquiry, /api/health
       -> middleware (rate limit, JWT, upload, Joi)
            -> controllers
                 -> MongoDB / Cloudinary
```

## Project structure

```
.
├── server.js
├── config/cloudinary.js
├── controllers/
├── middleware/
├── models/                 # Property, Inquiry
├── src/models/User.js      # Admin/demo users
├── routes/
├── utils/
├── validators/
├── .env.example
└── package.json
```

`utils/seedProperties.js` is gitignored. `npm run seed-properties` only works if you add that file locally.

## API overview

Base path is the host root. All JSON error bodies use `{ success: false, message }` (validation errors also include `errors`).

| Method | Route | Purpose | Auth |
| --- | --- | --- | --- |
| GET | `/api/health` | Process is up | Public |
| GET | `/api/properties` | List properties. Query: `type`, `minPrice`, `maxPrice`. Featured listings sort first. | Public |
| GET | `/api/properties/:id` | One property | Public |
| POST | `/api/properties` | Create listing (`multipart/form-data`, field `images`, max 20 files, 10MB each) | Bearer JWT; demo blocked |
| PUT | `/api/properties/:id` | Update listing (same multipart shape; `existingImages` / `deletedImages` as JSON strings) | Bearer JWT; demo blocked |
| DELETE | `/api/properties/:id` | Delete listing | Bearer JWT; demo blocked |
| POST | `/api/inquiry` | Create viewing/general inquiry | Public |
| GET | `/api/inquiry` | List inquiries (newest first, `propertyId` populated) | Bearer JWT |
| DELETE | `/api/inquiry/:id` | Delete inquiry | Bearer JWT; demo blocked |
| POST | `/api/auth/login` | Email/password login | Public; 15 attempts / 15 minutes |
| GET | `/api/auth/me` | Return decoded token payload | Bearer JWT |

Login success body: `{ success, message, token, role, isDemo }`.

Property types accepted by validation: `Apartment`, `Semi-Detached`, `Townhouse`.

## Auth

- Users live in MongoDB (`User`: email, password hash, role `admin` or `demo`).
- Passwords are hashed with bcrypt (10 rounds) on save.
- JWT is signed with `JWT_SECRET`, 24h expiry, payload `{ id, role }`.
- Login is rate-limited.
- Demo users receive `403` with `Action not allowed in Demo Mode` on mutating property/inquiry routes.

`npm run setup-admin` only prints a bcrypt hash. The running API does not read `ADMIN_PASSWORD_HASH`.

## Database

MongoDB via `MONGODB_URI`. Collections correspond to `Property`, `Inquiry`, and `User`. Listing images are URLs (Cloudinary); the older single `image` field is kept on the schema and normalised to `images[]` in responses.

## Environment variables

Copy `.env.example` to `.env`. Do not put real secrets in the example file.

| Variable | Required | Notes |
| --- | --- | --- |
| `MONGODB_URI` | Yes | `mongodb://` or `mongodb+srv://` |
| `JWT_SECRET` | Yes | Minimum 32 characters |
| `CLIENT_URL` | Strongly recommended in production | Comma/newline-separated origins. Empty currently allows any origin. |
| `CLOUDINARY_CLOUD_NAME` | For image upload | |
| `CLOUDINARY_API_KEY` | For image upload | |
| `CLOUDINARY_API_SECRET` | For image upload | |
| `PORT` | No | Defaults to `5000` |

## Local development

```bash
npm install
cp .env.example .env
# fill MONGODB_URI and JWT_SECRET at minimum
npm start
```

`npm start` and `npm run dev` both run `node server.js`. There is no test suite (`npm test` is not defined).

Health check: `GET http://localhost:5000/api/health`.

## Deployment

`package.json` `main` is `server.js`. Hosts that run `node server.js` or `npm start` match the current entry. Set `CLIENT_URL` to the real frontend origin(s). A public API base URL is not recorded in this repository.

## Frontend

Separate repo: [nexu-ireland-frontend](https://github.com/mohammadsaqib2064/nexu-ireland-frontend)

Live frontend (GitHub homepage field): https://nexu-ireland-frontend.vercel.app
