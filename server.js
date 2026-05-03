require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const validateEnv = require('./utils/validateEnv');
const errorHandler = require('./middleware/errorHandler');
const { authenticate } = require('./middleware/auth');

(async () => {
  try {
    await validateEnv();
    
    const app = express();

    app.use(helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          scriptSrc: ["'self'"],
          imgSrc: ["'self'", "data:", "https:"],
        },
      },
      crossOriginEmbedderPolicy: false,
    }));

    const normalizeOrigin = (value) => {
      if (!value || typeof value !== 'string') return '';
      const trimmed = value.trim().replace(/^['"]+|['"]+$/g, '');
      if (!trimmed) return '';
      return trimmed.replace(/\/+$/, '').toLowerCase();
    };

    const parseAllowedOrigins = (raw) => {
      if (!raw || typeof raw !== 'string') return [];
      return raw
        .split(/[\n,]+/)
        .map((s) => normalizeOrigin(s))
        .filter(Boolean);
    };

    const originIsAllowed = (requestOrigin, allowedList) => {
      const req = normalizeOrigin(requestOrigin);
      if (!req) return false;
      if (allowedList.includes(req)) return true;

      let requestHostname = '';
      try {
        requestHostname = new URL(req).hostname.toLowerCase();
      } catch {
        return false;
      }

      for (const entry of allowedList) {
        try {
          const withScheme = entry.startsWith('http') ? entry : `https://${entry}`;
          const { hostname: allowedHost } = new URL(withScheme);
          const ah = allowedHost.toLowerCase();
          if (requestHostname === ah) return true;
          if (ah.endsWith('.vercel.app')) {
            const slug = ah.replace(/\.vercel\.app$/i, '');
            if (
              requestHostname.endsWith('.vercel.app') &&
              (requestHostname === `${slug}.vercel.app` ||
                requestHostname.startsWith(`${slug}-`))
            ) {
              return true;
            }
          }
        } catch {
          continue;
        }
      }
      return false;
    };

    const getCorsOrigin = () => {
      const raw = process.env.CLIENT_URL;
      if (!raw || !String(raw).trim()) {
        return true;
      }
      const allowed = parseAllowedOrigins(raw);
      if (allowed.length === 0) {
        return true;
      }

      console.log(`CORS: ${allowed.length} allowed origin(s) configured (Vercel previews matched by slug).`);

      return (origin, callback) => {
        if (!origin) {
          callback(null, true);
          return;
        }
        if (originIsAllowed(origin, allowed)) {
          callback(null, true);
        } else {
          console.warn(`CORS blocked origin: ${origin}. Parsed allow list: ${allowed.join(' | ')}`);
          callback(null, false);
        }
      };
    };

    app.use(cors({
      origin: getCorsOrigin(),
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      optionsSuccessStatus: 204,
    }));

    app.use(express.json({ limit: '50mb' }));
    app.use(express.urlencoded({ extended: true, limit: '50mb' }));

    app.use('/api/inquiry', require('./routes/inquiry'));
    app.use('/api/properties', require('./routes/properties'));
    app.use('/api/auth', require('./routes/auth'));
    app.get('/api/auth/me', authenticate, (req, res) => {
      res.status(200).json({ success: true, user: req.user });
    });

    app.get('/api/health', (req, res) => {
      res.json({ status: 'OK', message: 'Server is running' });
    });

    app.use((req, res) => {
      res.status(404).json({
        success: false,
        message: 'Route not found',
      });
    });

    app.use(errorHandler);

    let mongoUri = process.env.MONGODB_URI.trim();
    if (mongoUri.startsWith('=')) {
      mongoUri = mongoUri.substring(1).trim();
    }

    const PORT = process.env.PORT || 5000;

    mongoose.connect(mongoUri)
      .then(() => {
        console.log('MongoDB Atlas Connected Successfully');
        console.log(`Database: ${mongoose.connection.name}`);
        
        const server = app.listen(PORT, () => {
          console.log(`Server running on port ${PORT}`);
        });

        // Allow large multipart uploads enough time to finish.
        server.requestTimeout = 10 * 60 * 1000; // 10 minutes
        server.headersTimeout = 11 * 60 * 1000; // must be > requestTimeout
        server.keepAliveTimeout = 75 * 1000;
      })
      .catch((err) => {
        console.error('MongoDB Connection Error:', err.message);
        console.error('Failed to connect to database. Server startup aborted.');
        process.exit(1);
      });
  } catch (error) {
    console.error('Startup Error:', error);
    process.exit(1);
  }
})();
