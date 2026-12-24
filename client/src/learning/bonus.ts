import type { challenges } from "./engine.ts";

// Only accept parameters. Neither commands nor grading rules come from the model.
const reports = {
  service: {
    source: "/lab/services",
    pattern: "inactive",
    row: "worker inactive",
    subject: "inactive service",
  },
  disk: {
    source: "/lab/capacity",
    pattern: "100%",
    row: "/var 100%",
    subject: "full filesystem",
  },
  log: {
    source: "/var/log/app.log",
    pattern: "ERROR",
    row: "ERROR Missing config",
    subject: "error event",
  },
};
export const requestBonus =
  "Create a Linux incident response challenge. Return only JSON without markdown. Choose a fictional lower-case project slug of 3 to 16 letters, one report type (service, disk or log) and one permission mode (600 or 640). Example format " +
  JSON.stringify({ project: "falcon", report: "log", mode: "600" });
export function bonusTask(answer: string): (typeof challenges)[number] {
  const data = JSON.parse(
    answer.trim().replace(/^\x60{3}(?:json)?|\x60{3}$/g, ""),
  );
  const { project, report, mode } = data;
  if (
    typeof project !== "string" ||
    !/^[a-z]{3,16}$/.test(project) ||
    typeof report !== "string" ||
    !Object.hasOwn(reports, report) ||
    !["600", "640"].includes(mode)
  )
    throw Error("Invalid task");
  const spec = reports[report as keyof typeof reports];
  const dir = "drills/" + project;
  const file = dir + "/" + report + ".txt";
  return {
    id: "bonus-" + project + "-" + report + "-" + mode,
    title: "Incident drill · " + project,
    difficulty: "Intermediate · Gemini bonus",
    scenario:
      "The " +
      project +
      " team needs the " +
      spec.subject +
      " row from " +
      spec.source +
      " for its incident review.",
    goal:
      "Create ~/" +
      dir +
      " and save just that row in ~/" +
      file +
      " with mode " +
      mode +
      ".",
    rules: [
      "directory " + dir,
      "text " + file + " " + spec.row,
      "mode " + file + " " + mode,
    ],
    hint:
      "Filter for " + spec.pattern + " and redirect the match into the report.",
    solution:
      "mkdir -p ~/" +
      dir +
      "\ngrep " +
      spec.pattern +
      " " +
      spec.source +
      " > ~/" +
      file +
      "\nchmod " +
      mode +
      " ~/" +
      file,
    reason:
      "Filtering limits the report to the incident. Mode " +
      mode +
      (mode === "640"
        ? " allows the group to read it."
        : " limits access to the owner."),
  };
}
