import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { getUsage } from '../services/usageService.js';
import { AUTH_COOKIE_NAME, authCookieOptions, createAuthToken } from '../middleware/requireAuth.js';

const passwordRounds = 12;
const passwordMaxBytes = 72;

function validateCredentials(body, includeName = false) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return 'Provide a JSON object.';
  const { name, email, password, confirmPassword } = body;
  if (includeName && (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80)) {
    return 'Name must be between 2 and 80 characters.';
  }
  if (typeof email !== 'string' || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return 'Provide a valid email address.';
  }
  if (typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password, 'utf8') > passwordMaxBytes) {
    return 'Password must be at least 8 characters and no more than 72 bytes.';
  }
  if (includeName && confirmPassword !== password) return 'Passwords do not match.';
  return null;
}

function publicUser(user) {
  return { id: String(user._id), name: user.name, email: user.email };
}

function setSession(res, user) {
  res.cookie(AUTH_COOKIE_NAME, createAuthToken(user._id), {
    ...authCookieOptions,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

export async function register(req, res, next) {
  const validationError = validateCredentials(req.body, true);
  if (validationError) return res.status(400).json({ status: 'error', message: validationError });

  try {
    const email = req.body.email.trim().toLowerCase();
    const passwordHash = await bcrypt.hash(req.body.password, passwordRounds);
    const user = await User.create({ name: req.body.name.trim(), email, passwordHash });
    setSession(res, user);
    return res.status(201).json({
      status: 'success',
      data: { user: publicUser(user), usage: await getUsage(user._id) },
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({ status: 'error', message: 'An account with that email already exists.' });
    }
    return next(error);
  }
}

export async function login(req, res, next) {
  const validationError = validateCredentials(req.body);
  if (validationError) return res.status(400).json({ status: 'error', message: validationError });

  try {
    const user = await User.findOne({ email: req.body.email.trim().toLowerCase() }).select('+passwordHash');
    if (!user) {
      return res.status(404).json({
        status: 'error',
        message: 'No account was found with this email. Please create an account first.',
      });
    }
    if (!(await bcrypt.compare(req.body.password, user.passwordHash))) {
      return res.status(401).json({ status: 'error', message: 'Email or password is incorrect.' });
    }
    setSession(res, user);
    return res.status(200).json({
      status: 'success',
      data: { user: publicUser(user), usage: await getUsage(user._id) },
    });
  } catch (error) {
    return next(error);
  }
}

export function logout(_req, res) {
  res.clearCookie(AUTH_COOKIE_NAME, authCookieOptions);
  return res.status(200).json({ status: 'success', message: 'You have been logged out.' });
}

export async function currentUser(req, res, next) {
  try {
    return res.status(200).json({
      status: 'success',
      data: { user: req.user, usage: await getUsage(req.user.id) },
    });
  } catch (error) {
    return next(error);
  }
}
