// node-cron: quét cảnh báo phụ huynh định kỳ
import cron from 'node-cron';
import { env } from '../config/env.js';
import { runAlertScan } from '../services/parent/alertService.js';
import logger from '../utils/logger.js';

let running = false;

/** Chạy một lượt quét; bỏ qua nếu lượt trước chưa xong. Không bao giờ ném lỗi ra ngoài. */
export async function runAlertJob() {
  if (running) return null;
  running = true;
  try {
    const result = await runAlertScan();
    logger.info(result, 'Quét cảnh báo');
    return result;
  } catch (error) {
    logger.error({ err: error }, 'Job cảnh báo lỗi');
    return null;
  } finally {
    running = false;
  }
}

export function startAlertCron() {
  if (!env.ALERT_ENABLED) return null;
  if (!cron.validate(env.ALERT_CRON)) {
    logger.error({ schedule: env.ALERT_CRON }, 'ALERT_CRON không hợp lệ, job cảnh báo không chạy');
    return null;
  }
  return cron.schedule(env.ALERT_CRON, runAlertJob, { timezone: 'Asia/Ho_Chi_Minh' });
}