const fs = require("node:fs");
const path = require("node:path");

const packageDirectory = path.dirname(
  require.resolve("react-phone-input-2/package.json")
);
const source = path.join(packageDirectory, "lib/style.css");
const destinationDirectory = path.resolve(__dirname, "../public/phone-input");

fs.mkdirSync(destinationDirectory, { recursive: true });
fs.copyFileSync(source, path.join(destinationDirectory, "style.css"));
