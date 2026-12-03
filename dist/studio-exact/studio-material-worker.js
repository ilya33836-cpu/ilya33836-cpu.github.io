import { officePixels } from './studio-material-pixels.js?v=startup-1';

self.onmessage = ({ data: plan }) => {
  const results = plan.map(job => ({ ...job, pixels: officePixels(job.kind, job.size, job.channels) }));
  const buffers = results.flatMap(({ pixels }) => Object.values(pixels).map(data => data.buffer));
  self.postMessage(results, buffers);
};
