// Make a Pro code by hand (gifts, testers, bank-transfer customers).
//   LICENSE_SECRET=your-secret node issue-license.js 31 "note for yourself"
const days = +process.argv[2] || 31, note = process.argv[3] || "";
if (!process.env.LICENSE_SECRET) { console.error("Set LICENSE_SECRET first (the same value the server uses)."); process.exit(1); }
const { newLicense, readLicense } = require("./server.js");
const t = newLicense(days, note), r = readLicense(t);
console.log("Pro code (valid " + days + " days, expires " + new Date(r.payload.exp).toISOString().slice(0, 10) + "):\n" + t + "\nCode id (for REVOKED_LICENSES): " + r.payload.id);
process.exit(0);
