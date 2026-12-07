const { route, sendJson } = require("../../lib/http");
const { getSpeakingTasks } = require("../../lib/speakingTasks");

module.exports = route("GET", async (req, res) => {
  sendJson(res, 200, {
    ok: true,
    stages: { pre: getSpeakingTasks("pre"), post: getSpeakingTasks("post") },
    storage: { folderName: "GramChain_speaking" },
    // Browser speech recognition (Chrome/Edge send the audio to their own servers).
    // Set SPEAKING_AUTO_RECOGNITION=off in Vercel to switch the automatic answer check off.
    autoRecognition: process.env.SPEAKING_AUTO_RECOGNITION !== "off"
  });
});
