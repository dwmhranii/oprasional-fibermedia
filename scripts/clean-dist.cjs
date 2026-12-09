const fs = require('fs');
const path = require('path');

// Keep existing assets until new build completes so the app doesn't go blank during builds.
// Orphaned assets are cleaned safely by copy-dist.cjs after compilation succeeds.
console.log('Build preparation ready (preserving active assets during compilation)...');
