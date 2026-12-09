const fs = require('fs');

const testLog = fs.readFileSync('C:/Users/Maharani/.gemini/antigravity/brain/3945e8cc-ba76-4a7d-a634-9ec31efa5a10/.system_generated/tasks/task-15873.log', 'utf8');
const blocks = testLog.split('────────────────────────────────────────────────────────');

const buckets = {
  '500_or_EXCEPTION': [],
  '403_FORBIDDEN': [],
  '404_NOT_FOUND': [],
  'OTHER_STATUS_OR_ASSERTION': [],
};

for (const block of blocks) {
  const header = block.match(/FAILED\s+(.+?)\s+>\s+([^\r\n]+)/);
  if (!header) continue;
  const name = `${header[1].trim()} > ${header[2].trim()}`;
  const body = block.replace(/\r?\n/g, ' ').replace(/\s+/g, ' ').trim();

  if (body.includes('received 500') || body.includes('QueryException') || body.includes('Error') || body.includes('Exception')) {
    buckets['500_or_EXCEPTION'].push({ name, snippet: body.slice(0, 380) });
  } else if (body.includes('received 403')) {
    buckets['403_FORBIDDEN'].push({ name, snippet: body.slice(0, 260) });
  } else if (body.includes('received 404')) {
    buckets['404_NOT_FOUND'].push({ name, snippet: body.slice(0, 260) });
  } else {
    buckets['OTHER_STATUS_OR_ASSERTION'].push({ name, snippet: body.slice(0, 320) });
  }
}

for (const [k, list] of Object.entries(buckets)) {
  console.log(`\n=== ${k} (${list.length}) ===`);
  for (const item of list) {
    console.log(`- ${item.name}\n  ${item.snippet}`);
  }
}
