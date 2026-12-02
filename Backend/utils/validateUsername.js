// Usernames: 3-20 characters, lowercase letters, numbers and underscore.
// Input is trimmed and lowercased first (same normalisation the rest of the app uses).
const USERNAME_RULE = /^[a-z0-9_]{3,20}$/;
const USERNAME_MESSAGE = "Username must be 3-20 characters: letters, numbers or underscore only";

// Returns { username, error }. `error` is null when the username is valid.
function validateUsername(raw) {
  const username = String(raw ?? "").trim().toLowerCase();
  if (!username) return { username, error: "Username is required" };
  if (!USERNAME_RULE.test(username)) return { username, error: USERNAME_MESSAGE };
  return { username, error: null };
}

module.exports = { validateUsername, USERNAME_MESSAGE };
