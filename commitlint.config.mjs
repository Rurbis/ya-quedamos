// Enforces Conventional Commits (feat:, fix:, docs:, test:, chore:, ...) on every commit message.
const config = {
  extends: ["@commitlint/config-conventional"],
};

export default config;
