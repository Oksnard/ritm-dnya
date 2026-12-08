const { workflowSuite } = require("./ui/harness.cjs");
workflowSuite((test) => {
  require("./ui/calendar-profile.cjs")(test);
  require("./ui/news-rituals.cjs")(test);
  require("./ui/recovery.cjs")(test);
  require("./ui/accessibility.cjs")(test);
});
