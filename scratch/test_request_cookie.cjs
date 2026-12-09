const http = require('http');

const cookies = 'remember_web_59ba36addc2b2f9401580f014c7f58ea4e30989d=eyJpdiI6ImpoUzF3cGg3dDMyRnB1eEcxUnUvdlE9PSIsInZhbHVlIjoiejhZcGQ0a21iQVJ4dUtWaHpaL2F4akFLWmJFTk1JdzVkVUpiaVN4Y21mT2E4TWdLS3VJV2lnS3JjdUJjdHFNMUhraTUrc2VrQ2tMZFUzc0lTVmF2TVlBY2grTCtHamhmQ1RFakkrS0ZpdzdMNDZXRmsxQ2hZakR4YTNyRUErWThGMVJFOC9qbHh6Z0sxT1V0UmFyUlNwdElnQjdNUC8ycVhpdVNJb29NV3JKcHdmSy9DNU10YmNMcmNmU2g2dXREQWJESC9VNzdLZzJ0bGIwTVI1SHJVSi94TlZ4SUNEU2ZqbjZZK29aQ0FGdz0iLCJtYWMiOiI5MTI3NjZmZWYwNjU3ZGQ2ODgzZjY2NTk5OGY4MjBlYzFjYWFmM2RhZTJhNDI1ODk2ODE0MmYxYzlhODdmNGQ5IiwidGFnIjoiIn0%3D; XSRF-TOKEN=eyJpdiI6ImdIS1Y3OWJnN3ByM3BTTTBFa216a2c9PSIsInZhbHVlIjoiODhSVW43cU9vbkwzTEZUamQwRjRYaVM4RjQrY2xrQ2FSN0VzTGdxU0hhdXdRUzVlK0tjclVZandlSU5Qajd4alF3Y1NsSDBPRjVtbkhLV1NyeFVxQlJUTGo0cWQ4bHlkbTh4QTZLQ0NuNDhTL0tqUXd2aUVsWFdFZmhiV2FjRG0iLCJtYWMiOiIwNjVmZDlhMjRhOGUzMjA5MDg4MzZmMGM4ZmY3MDdmNGNlZjhkYzIyNDIzYjM0ZDRkOWU0ODMxNGNhZjUyYWI1IiwidGFnIjoiIn0%3D; laravel-session=eyJpdiI6IkFJT09kbUprdXR6ZTI2MGQ0a0k1d1E9PSIsInZhbHVlIjoiaEloOCtyWW9TZnRMQXp4NzYvUGlKZUZscnd3RjI5V3pkVGRqUThYRldURFZXY25CT002ZUQ2MmdkUUx3NVV5YXZldFJSOUZIaUMrVWlWZ3lQZXIwWHNubUZtbzNnQmoydUQyaE54UytZVmUreE9DK3BodUk3S1FQU3BmazVJd0siLCJtYWMiOiIwOTMwN2IwYTA1ZDY0MGVhZDRkZjhhZTY2YTJjNWJhZWYyNmNlZDlmMjhkMjJkZTlmODIwODM1YjJjOTcwZTNkIiwidGFnIjoiIn0%3D';

const req = http.request({
  hostname: 'localhost',
  port: 8000,
  path: '/complaints',
  method: 'GET',
  headers: {
    'Cookie': cookies,
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
  },
  timeout: 10000
}, (res) => {
  console.log('Status:', res.statusCode);
  let data = '';
  res.on('data', chunk => data += chunk);
  res.on('end', () => {
    console.log('Response length:', data.length);
    console.log('Response preview:', data.substring(0, 300));
  });
});

req.on('timeout', () => {
  console.error('Request timed out after 10s!');
  req.destroy();
});

req.on('error', (err) => {
  console.error('Error:', err.message);
});

req.end();
