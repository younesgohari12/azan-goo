// پیگیری نتیجه‌ی Job از طریق GET /jobs/{job_id}

import { api } from '../api.js';

const FINAL = new Set(['sent', 'failed', 'unknown', 'cancelled', 'done']);

export function watchJob(jobId, onUpdate, { interval = 1400, maxPolls = 16 } = {}) {
  let stopped = false;
  let timer = null;
  let polls = 0;

  const tick = async () => {
    if (stopped) return;
    polls += 1;
    try {
      const job = await api.getJob(jobId);
      if (stopped) return;
      onUpdate(job, null);
      if (FINAL.has(job.status)) {
        stopped = true;
        return;
      }
    } catch (err) {
      if (stopped) return;
      onUpdate(null, err);
      if (polls >= maxPolls) {
        stopped = true;
        return;
      }
    }
    if (polls >= maxPolls) {
      stopped = true;
      return;
    }
    timer = setTimeout(tick, interval);
  };

  timer = setTimeout(tick, interval);

  return () => {
    stopped = true;
    clearTimeout(timer);
  };
}
