// Is the dev server up? Prints the status of http://localhost:5180/ (200 = up) and exits 1 if it isn't.
// The office's workers can't run curl; they run this. node scripts/ping-dev.mjs [url]
const url = process.argv[2] || 'http://localhost:5180/';
try {
  const r = await fetch(url);
  console.log(url, r.status);
  process.exit(r.status === 200 ? 0 : 1);
} catch (e) {
  console.log(url, 'DOWN', e.cause?.code || e.message);
  process.exit(1);
}
