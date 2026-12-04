import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { createHash, randomBytes } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Resend } from 'resend';
import { query, initializeDatabase } from './db-neon.js';
import { createOperationsRoutes } from './operations.js';
import { createPilotCheckout, initializePilotCheckout } from './pilot-checkout.js';

const resend = new Resend(process.env.RESEND_API_KEY);

const app = express();
const pilotCheckout = createPilotCheckout();

// Middleware
app.use(cors({
  origin: '*',
  credentials: false,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use('/api', (_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
if (pilotCheckout) {
  app.post('/api/pilot/webhook', express.raw({ type: 'application/json' }), pilotCheckout.webhook);
}
app.use(express.json());

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET || JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET must be configured with at least 32 characters');
}

// Email Templates (Outlook-compatible)
function getWelcomeEmailTemplate(name, email) {
  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
      </head>
      <body style="margin: 0; padding: 0; font-family: Arial, sans-serif; background-color: #f5f5f5;">
        <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f5f5f5;">
          <tr>
            <td align="center" style="padding: 20px;">
              <table width="600" cellpadding="0" cellspacing="0" style="background-color: white; border-collapse: collapse;">
                <!-- Header -->
                <tr>
                  <td align="center" style="background-color: #667eea; color: white; padding: 30px 20px; text-align: center;">
                    <h1 style="margin: 0; font-size: 32px; font-weight: bold;">Welcome to VitalityTracker! 🎉</h1>
                  </td>
                </tr>
                <!-- Content -->
                <tr>
                  <td style="padding: 30px 20px; background-color: #ffffff; color: #333;">
                    <p style="margin: 0 0 15px 0; font-size: 16px; line-height: 1.6;">Hi ${name || 'there'},</p>
                    <p style="margin: 0 0 25px 0; font-size: 16px; line-height: 1.6;">Thanks for signing up! You're all set to start tracking your health and fitness journey.</p>

                    <!-- Feature 1 -->
                    <table width="100%" cellpadding="0" cellspacing="0" style="margin: 20px 0; border-left: 4px solid #667eea;">
                      <tr>
                        <td style="padding: 15px; background-color: #fafafa;">
                          <p style="margin: 0 0 8px 0; font-size: 18px;">📊 <strong>Track Daily Nutrition</strong></p>
                          <p style="margin: 0; font-size: 14px; color: #666;">Log your calorie intake and monitor your protein consumption.</p>
                        </td>
                      </tr>
                    </table>

                    <!-- Feature 2 -->
                    <table width="100%" cellpadding="0" cellspacing="0" style="margin: 20px 0; border-left: 4px solid #667eea;">
                      <tr>
                        <td style="padding: 15px; background-color: #fafafa;">
                          <p style="margin: 0 0 8px 0; font-size: 18px;">👟 <strong>Monitor Your Steps</strong></p>
                          <p style="margin: 0; font-size: 14px; color: #666;">Set daily step goals and watch your progress in real-time.</p>
                        </td>
                      </tr>
                    </table>

                    <!-- Feature 3 -->
                    <table width="100%" cellpadding="0" cellspacing="0" style="margin: 20px 0; border-left: 4px solid #667eea;">
                      <tr>
                        <td style="padding: 15px; background-color: #fafafa;">
                          <p style="margin: 0 0 8px 0; font-size: 18px;">📈 <strong>Track Body Measurements</strong></p>
                          <p style="margin: 0; font-size: 14px; color: #666;">Record and visualize your progress with detailed body metrics.</p>
                        </td>
                      </tr>
                    </table>

                    <p style="margin: 30px 0 20px 0; font-size: 16px; line-height: 1.6;">Ready to get started? Log in and create your first daily report!</p>

                    <!-- CTA Button -->
                    <table width="100%" cellpadding="0" cellspacing="0">
                      <tr>
                        <td align="center" style="padding: 20px 0;">
                          <a href="${process.env.FRONTEND_URL}" style="display: inline-block; background-color: #667eea; color: white; padding: 12px 30px; text-decoration: none; font-weight: bold; font-size: 16px;">Go to VitalityTracker</a>
                        </td>
                      </tr>
                    </table>

                    <p style="margin: 30px 0 0 0; font-size: 14px; color: #999;">Questions? We're here to help. Just reply to this email.</p>
                  </td>
                </tr>
                <!-- Footer -->
                <tr>
                  <td style="padding: 20px; background-color: #f9f9f9; border-top: 1px solid #eee; text-align: center; font-size: 12px; color: #999;">
                    <p style="margin: 0;">© 2026 VitalityTracker. All rights reserved.</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </body>
    </html>
  `;
}

function getResetPasswordEmailTemplate(resetLink) {
  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
      </head>
      <body style="margin: 0; padding: 0; font-family: Arial, sans-serif; background-color: #f5f5f5;">
        <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f5f5f5;">
          <tr>
            <td align="center" style="padding: 20px;">
              <table width="600" cellpadding="0" cellspacing="0" style="background-color: white; border-collapse: collapse;">
                <!-- Header -->
                <tr>
                  <td align="center" style="background-color: #667eea; color: white; padding: 30px 20px; text-align: center;">
                    <h1 style="margin: 0; font-size: 28px; font-weight: bold;">Reset Your Password</h1>
                  </td>
                </tr>
                <!-- Content -->
                <tr>
                  <td style="padding: 30px 20px; background-color: #ffffff; color: #333;">
                    <p style="margin: 0 0 25px 0; font-size: 16px; line-height: 1.6;">We received a request to reset your VitalityTracker password.</p>

                    <!-- CTA Button -->
                    <table width="100%" cellpadding="0" cellspacing="0">
                      <tr>
                        <td align="center" style="padding: 20px 0;">
                          <a href="${resetLink}" style="display: inline-block; background-color: #667eea; color: white; padding: 12px 30px; text-decoration: none; font-weight: bold; font-size: 16px;">Reset Password</a>
                        </td>
                      </tr>
                    </table>

                    <p style="margin: 20px 0 10px 0; text-align: center; font-size: 14px; color: #666;">Or copy this link:</p>
                    <p style="margin: 0 0 25px 0; text-align: center; word-break: break-all; color: #667eea; font-size: 12px;"><a href="${resetLink}" style="color: #667eea; text-decoration: none;">${resetLink}</a></p>

                    <!-- Alert Box -->
                    <table width="100%" cellpadding="0" cellspacing="0" style="margin: 20px 0; border-left: 4px solid #ffc107; background-color: #fffbf0;">
                      <tr>
                        <td style="padding: 15px;">
                          <p style="margin: 0 0 8px 0; font-size: 16px; font-weight: bold;">⏱️ This link expires in 1 hour</p>
                          <p style="margin: 0; font-size: 14px; color: #666;">If you didn't request a password reset, you can safely ignore this email.</p>
                        </td>
                      </tr>
                    </table>

                    <p style="margin: 30px 0 0 0; font-size: 14px; color: #666;">Questions? Contact our support team.</p>
                  </td>
                </tr>
                <!-- Footer -->
                <tr>
                  <td style="padding: 20px; background-color: #f9f9f9; border-top: 1px solid #eee; text-align: center; font-size: 12px; color: #999;">
                    <p style="margin: 0;">© 2026 VitalityTracker. All rights reserved.</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </body>
    </html>
  `;
}

// ============ AUTH ENDPOINTS ============

function validEmail(email) {
  return typeof email === 'string' && email.length <= 255 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function validPassword(password) {
  return typeof password === 'string' && password.length >= 8 && Buffer.byteLength(password) <= 72;
}

function signSession(user) {
  return jwt.sign({ userId: user.id, sessionVersion: user.session_version }, JWT_SECRET, {
    expiresIn: '7d',
    algorithm: 'HS256',
  });
}

function hashResetToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

// Register
app.post('/api/auth/register', async (req, res) => {
  try {
    const { email, password, name } = req.body ?? {};
    if (!validEmail(email) || !validPassword(password) ||
        (name !== undefined && (typeof name !== 'string' || name.length > 255))) {
      return res.status(400).json({ error: 'Invalid registration details' });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create user
    const result = await query(
      'INSERT INTO users (email, password, name, created_at) VALUES ($1, $2, $3, NOW()) ON CONFLICT (email) DO NOTHING RETURNING id, email, name, session_version',
      [email, hashedPassword, name || email.split('@')[0]]
    );

    const account = result.rows[0];
    if (!account) {
      return res.status(400).json({ error: 'Email already registered' });
    }

    const user = { id: account.id, email: account.email, name: account.name };

    // Send welcome email
    try {
      await resend.emails.send({
        from: 'noreply@contact.vitalitytracker.fit',
        to: email,
        subject: 'Welcome to VitalityTracker! 🎉',
        html: getWelcomeEmailTemplate(user.name, email)
      });
    } catch {
      console.warn('Welcome email sending failed');
    }

    // Create JWT token
    const token = signSession(account);

    res.status(201).json({ user, token });
  } catch {
    console.error('Register failed');
    res.status(500).json({ error: 'Registration failed' });
  }
});

// Login
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body ?? {};
    if (!validEmail(email) || typeof password !== 'string') {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    // Find user
    const result = await query(
      'SELECT id, email, name, password, session_version FROM users WHERE email = $1',
      [email]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const user = result.rows[0];

    // Verify password
    const isValidPassword = await bcrypt.compare(password, user.password);
    if (!isValidPassword) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    // Create JWT token
    const token = signSession(user);

    res.json({
      user: { id: user.id, email: user.email, name: user.name },
      token,
    });
  } catch {
    console.error('Login failed');
    res.status(500).json({ error: 'Login failed' });
  }
});

// Forgot Password
app.post('/api/auth/forgot-password', async (req, res) => {
  try {
    const { email } = req.body ?? {};
    if (!validEmail(email)) {
      return res.json({ message: 'If email exists, a reset link will be sent' });
    }

    // Find user (but don't reveal if email exists)
    const userResult = await query(
      'SELECT id, email, session_version FROM users WHERE email = $1',
      [email]
    );

    // Always return 200 to avoid email enumeration
    if (userResult.rows.length === 0) {
      return res.json({ message: 'If email exists, a reset link will be sent' });
    }

    const user = userResult.rows[0];
    const token = randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 3600000); // 1 hour

    // Save reset token
    await query(
      'INSERT INTO password_reset_tokens (user_id, token, expires_at, session_version) VALUES ($1, $2, $3, $4)',
      [user.id, hashResetToken(token), expiresAt, user.session_version]
    );

    // Send email
    const resetLink = `${process.env.FRONTEND_URL}/reset-password?token=${token}`;
    try {
      await resend.emails.send({
        from: 'noreply@contact.vitalitytracker.fit',
        to: email,
        subject: 'Reset Your VitalityTracker Password',
        html: getResetPasswordEmailTemplate(resetLink)
      });
    } catch {
      console.warn('Password reset email sending failed');
      // Continue anyway - token is saved in DB
    }

    res.json({ message: 'If email exists, a reset link will be sent' });
  } catch {
    console.error('Forgot password failed');
    res.status(500).json({ error: 'Failed to process reset request' });
  }
});

// Reset Password
app.post('/api/auth/reset-password', async (req, res) => {
  try {
    const { token, newPassword } = req.body ?? {};

    if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token) || !validPassword(newPassword)) {
      return res.status(400).json({ error: 'Invalid token or password' });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    const result = await query(
      `WITH consumed AS (
        UPDATE password_reset_tokens
        SET used = true
        WHERE token = $2 AND used = false AND expires_at > NOW()
        RETURNING user_id, session_version
      )
      UPDATE users SET password = $1, session_version = users.session_version + 1
      FROM consumed
      WHERE users.id = consumed.user_id AND users.session_version = consumed.session_version
      RETURNING users.id`,
      [hashedPassword, hashResetToken(token)]
    );

    if (result.rows.length === 0) {
      return res.status(400).json({ error: 'Invalid or expired reset token' });
    }

    res.json({ message: 'Password reset successfully' });
  } catch {
    console.error('Reset password failed');
    res.status(500).json({ error: 'Failed to reset password' });
  }
});

async function sessionUserId(authorization) {
  const token = /^Bearer ([^\s]+)$/i.exec(authorization ?? '')?.[1];
  if (!token) return null;

  let decoded;
  try {
    decoded = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
  } catch {
    return null;
  }

  const version = decoded.sessionVersion ?? 0;
  if (!Number.isSafeInteger(decoded.userId) || decoded.userId < 1 ||
      typeof decoded.exp !== 'number' || !Number.isSafeInteger(version) || version < 0) {
    return null;
  }
  const account = await query('SELECT id FROM users WHERE id = $1 AND session_version = $2', [
    decoded.userId, version,
  ]);
  return account.rows[0]?.id ?? null;
}

async function verifyToken(req, res, next) {
  let userId;
  try {
    userId = await sessionUserId(req.headers.authorization);
  } catch {
    console.error('Session verification unavailable');
    return res.status(503).json({ error: 'Session verification unavailable' });
  }
  if (!userId) return res.status(401).json({ error: 'Invalid or expired session' });
  req.userId = userId;
  next();
}

if (pilotCheckout) {
  app.use('/api/pilot', verifyToken, pilotCheckout.routes);
  app.use('/api/pilot', (error, _req, res, next) => {
    if (res.headersSent) return next(error);
    const stripeTypes = [
      'StripeAuthenticationError', 'StripePermissionError', 'StripeInvalidRequestError',
      'StripeConnectionError', 'StripeAPIError', 'StripeRateLimitError', 'StripeIdempotencyError',
    ];
    const diagnostic = stripeTypes.includes(error.type)
      ? { provider: 'stripe', type: error.type,
          status: Number.isInteger(error.statusCode) ? error.statusCode : undefined }
      : { provider: 'application',
          sqlState: /^[0-9A-Z]{5}$/.test(error.code ?? '') ? error.code : undefined };
    console.error('Pilot checkout request failed', diagnostic);
    res.status(503).json({ error: 'Pilot checkout is temporarily unavailable' });
  });
}

// ============ MEASUREMENTS ENDPOINTS ============

app.get('/api/measurements', verifyToken, async (req, res) => {
  try {
    const result = await query(
      'SELECT * FROM measurements WHERE user_id = $1 ORDER BY date DESC',
      [req.userId]
    );
    res.json(result.rows);
  } catch {
    console.error('Get measurements failed');
    res.status(500).json({ error: 'Failed to get measurements' });
  }
});

app.post('/api/measurements', verifyToken, async (req, res) => {
  try {
    const { type, value, unit, date, goal_value } = req.body;

    const result = await query(
      'INSERT INTO measurements (user_id, type, value, unit, date, goal_value) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *',
      [req.userId, type, value, unit, date, goal_value || null]
    );

    res.status(201).json(result.rows[0]);
  } catch {
    console.error('Create measurement failed');
    res.status(500).json({ error: 'Failed to create measurement' });
  }
});

app.put('/api/measurements/:id', verifyToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { type, value, unit, date, goal_value } = req.body;

    const result = await query(
      'UPDATE measurements SET type = $1, value = $2, unit = $3, date = $4, goal_value = $5 WHERE id = $6 AND user_id = $7 RETURNING *',
      [type, value, unit, date, goal_value || null, id, req.userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Measurement not found' });
    }

    res.json(result.rows[0]);
  } catch {
    console.error('Update measurement failed');
    res.status(500).json({ error: 'Failed to update measurement' });
  }
});

// ============ DAILY REPORTS ENDPOINTS ============

app.get('/api/daily-reports', verifyToken, async (req, res) => {
  try {
    const result = await query(
      'SELECT * FROM daily_reports WHERE user_id = $1 ORDER BY date DESC',
      [req.userId]
    );
    res.json(result.rows);
  } catch {
    console.error('Get daily reports failed');
    res.status(500).json({ error: 'Failed to get daily reports' });
  }
});

app.post('/api/daily-reports', verifyToken, async (req, res) => {
  try {
    const { date, steps, calories_consumed, protein_consumed, exercises_done, meals_count, submitted } = req.body;

    // Check if report already exists for this date - cast to date to ignore time
    const existing = await query(
      'SELECT * FROM daily_reports WHERE user_id = $1 AND date::DATE = $2::DATE',
      [req.userId, date]
    );

    if (existing.rows.length > 0) {
      // Update existing instead of creating
      const result = await query(
        `UPDATE daily_reports SET steps = $1, calories_consumed = $2, protein_consumed = $3, exercises_done = $4, meals_count = $5, submitted = $6 WHERE user_id = $7 AND date::DATE = $8::DATE RETURNING *`,
        [steps || 0, calories_consumed || 0, protein_consumed || 0, exercises_done || 0, meals_count || 0, submitted || false, req.userId, date]
      );
      return res.json(result.rows[0]);
    }

    const result = await query(
      'INSERT INTO daily_reports (user_id, date, steps, calories_consumed, protein_consumed, exercises_done, meals_count, submitted, calories_goal, steps_goal, exercises_goal) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 1766, 7000, 3) RETURNING *',
      [req.userId, date, steps || 0, calories_consumed || 0, protein_consumed || 0, exercises_done || 0, meals_count || 0, submitted || false]
    );

    res.status(201).json(result.rows[0]);
  } catch {
    console.error('Create daily report failed');
    res.status(500).json({ error: 'Failed to create daily report' });
  }
});

app.put('/api/daily-reports/:id', verifyToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { date, steps, calories_consumed, protein_consumed, exercises_done, meals_count, submitted } = req.body;

    // Build update query dynamically based on provided fields
    const updates = [];
    const values = [];
    let paramIndex = 1;

    if (date !== undefined) {
      updates.push(`date = $${paramIndex++}`);
      values.push(date);
    }
    if (steps !== undefined) {
      updates.push(`steps = $${paramIndex++}`);
      values.push(steps);
    }
    if (calories_consumed !== undefined) {
      updates.push(`calories_consumed = $${paramIndex++}`);
      values.push(calories_consumed);
    }
    if (protein_consumed !== undefined) {
      updates.push(`protein_consumed = $${paramIndex++}`);
      values.push(protein_consumed);
    }
    if (exercises_done !== undefined) {
      updates.push(`exercises_done = $${paramIndex++}`);
      values.push(exercises_done);
    }
    if (meals_count !== undefined) {
      updates.push(`meals_count = $${paramIndex++}`);
      values.push(meals_count);
    }
    if (submitted !== undefined) {
      updates.push(`submitted = $${paramIndex++}`);
      values.push(submitted);
    }

    if (updates.length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    values.push(id);
    values.push(req.userId);

    const result = await query(
      `UPDATE daily_reports SET ${updates.join(', ')} WHERE id = $${paramIndex++} AND user_id = $${paramIndex} RETURNING *`,
      values
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Daily report not found' });
    }

    res.json(result.rows[0]);
  } catch {
    console.error('Update daily report failed');
    res.status(500).json({ error: 'Failed to update daily report' });
  }
});

// ============ FOODS ENDPOINT ============

app.get('/api/foods', async (req, res) => {
  try {
    const result = await query(
      'SELECT * FROM foods ORDER BY category, name'
    );
    res.json(result.rows);
  } catch {
    console.error('Get foods failed');
    res.status(500).json({ error: 'Failed to get foods' });
  }
});

app.use('/api/operations', createOperationsRoutes(verifyToken));

const productEvents = new Set(['pilot_viewed', 'checkout_opened', 'checkout_returned']);

if (process.env.PRODUCT_ANALYTICS_ENABLED === 'true') {
  app.post('/api/product-events', verifyToken, async (req, res) => {
    const body = req.body;
    if (!body || Object.keys(body).length !== 1 || !productEvents.has(body.event)) {
      return res.status(400).json({ error: 'Invalid product event' });
    }
    await query(`INSERT INTO product_event_counts (day, event)
      VALUES ((now() AT TIME ZONE 'UTC')::date, $1)
      ON CONFLICT (day, event) DO UPDATE SET count = product_event_counts.count + 1`, [body.event]);
    res.json({ received: true });
  });
}

// ============ FEEDBACK ENDPOINT ============

app.post('/api/feedback', async (req, res) => {
  try {
    const { message, rating } = req.body;
    const userId = await sessionUserId(req.headers.authorization);
    if (req.headers.authorization && !userId) {
      return res.status(401).json({ error: 'Invalid or expired session' });
    }

    if (typeof message !== 'string' || !message.trim() || message.length > 2000) {
      return res.status(400).json({ error: 'Feedback must be between 1 and 2000 characters' });
    }
    if (rating != null && (!Number.isInteger(rating) || rating < 1 || rating > 5)) {
      return res.status(400).json({ error: 'Rating must be between 1 and 5' });
    }

    const result = await query(
      'INSERT INTO feedback (user_id, message, rating) VALUES ($1, $2, $3) RETURNING id, created_at',
      [userId, message.trim(), rating || null]
    );

    res.status(201).json({
      id: result.rows[0].id,
      message: 'Thank you for your feedback!'
    });
  } catch {
    console.error('Feedback failed');
    res.status(500).json({ error: 'Failed to submit feedback' });
  }
});

// ============ HEALTH CHECK ============

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

if (pilotCheckout) {
  const frontend = fileURLToPath(new URL('../dist/', import.meta.url));
  const staticFrontend = express.static(frontend);
  app.use((req, res, next) => {
    if (req.path === '/api' || req.path.startsWith('/api/')) return next();
    staticFrontend(req, res, next);
  });
  app.get(/^(?!\/api(?:\/|$))\/(?:[^.]*$)/, (req, res, next) => {
    if (!req.accepts('html')) return next();
    res.sendFile('index.html', { root: frontend });
  });
}

// Start server
const PORT = process.env.PORT || 3001;

async function start() {
  try {
    console.log('Initializing database...');
    await initializeDatabase();
    if (pilotCheckout) await initializePilotCheckout();
    console.log('Database initialized successfully');
  } catch (error) {
    console.error('Failed to initialize database');
    process.exit(1);
  }

  app.listen(PORT, () => {
    console.log(`API server running on port ${PORT}`);
  });

  // Handle errors
  process.on('unhandledRejection', (reason, promise) => {
    console.error('Unhandled Rejection at:', promise, 'reason:', reason);
  });

  process.on('uncaughtException', (error) => {
    console.error('Uncaught Exception:', error);
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  start().catch(() => {
    console.error('Failed to start server');
    process.exitCode = 1;
  });
}

export default app;
