import { getUsage } from '../services/usageService.js';

export async function currentUsage(req, res, next) {
  try {
    return res.status(200).json({ status: 'success', data: await getUsage(req.user.id) });
  } catch (error) {
    return next(error);
  }
}
